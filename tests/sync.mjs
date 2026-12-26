import { test } from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { initializeApp, deleteApp } from 'firebase/app'
import {
  disableNetwork,
  enableNetwork,
  connectFirestoreEmulator,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  getFirestore,
  terminate,
  onSnapshot,
} from 'firebase/firestore'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
mkdirSync('outputs', { recursive: true })
await build({
  stdin: {
    contents:
      'export * from "./lib/sync";export * from "./lib/cloud";export * from "./lib/local";export * from "./lib/reconcile"',
    resolveDir: process.cwd(),
  },
  bundle: true,
  packages: 'external',
  platform: 'node',
  format: 'esm',
  outfile: 'outputs/test-sync.mjs',
})
const { merge, seal, openPacket, compareAndSet, reconcile, restore, backup } = await import(
  pathToFileURL('outputs/test-sync.mjs')
)
const base = {
  name: 'Teste',
  incomes: { '2026-12': 120000 },
  items: [
    {
      id: 'agendado',
      name: 'Energia',
      day: '2027-01-10',
      type: 'Conta',
      category: 'Outros',
      cents: 3400,
      paid: false,
      income: false,
      scheduled: true,
    },
  ],
}
const secret = 'apenas teste fictício'
const change = (cents) => ({ ...base, items: [{ ...base.items[0], cents }] })
test('Mescla renda, limites e agenda sem duplicar', () => {
  const a = { ...base, incomes: { '2026-12': 140000 }, limits: { '2026-12': { Outros: 123 } } }
  const b = change(2000)
  const r = merge(base, a, b)
  assert.equal(r.conflicts, 0)
  assert.equal(r.data.items.length, 1)
  assert.equal(r.data.items[0].cents, 2000)
  assert.equal(r.data.items[0].scheduled, true)
  assert.equal(r.data.incomes['2026-12'], 140000)
  assert.equal(r.data.limits['2026-12'].Outros, 123)
})
test('Excluir de um lado e editar do outro requer decisão', () => {
  const a = { ...base, items: [] }
  assert.equal(merge(base, a, change(8000)).conflicts, 1)
  assert.equal(merge(base, a, change(8000), 'local').data.items.length, 0)
  assert.equal(merge(base, a, change(8000), 'remote').data.items.length, 1)
  assert.equal(merge(base, a, base).data.items.length, 0)
})
test('Compatibilidade Tigre-2, isolamento por conta e revisão', async () => {
  const old = await backup(base, secret)
  assert.equal(JSON.parse(old).format, 'Tigre-2')
  const p = await seal('a', secret, 1, await restore(old, secret))
  assert(!p.box.includes('Energia'))
  assert.deepEqual(await openPacket('a', secret, p), base)
  await assert.rejects(openPacket('b', secret, p))
  await assert.rejects(openPacket('a', secret, { ...p, rev: 2 }))
  await assert.rejects(openPacket('a', 'senha errada', p))
})
test('Consentimento só vale enquanto a revisão local e remota coincidem', async () => {
  let writes = 0
  let packet = null
  const fake = {
    scope: 'a',
    read: async () => packet,
    write: async () => {
      writes++
      return true
    },
  }
  const run = (rev, answer) =>
    reconcile(
      fake,
      secret,
      base,
      rev,
      null,
      () => true,
      async () => assert.fail(),
      () => {},
      answer,
    )
  const request = await run(1)
  assert.equal(request.choices[0], 'local')
  assert.equal((await run(2, { request, choice: 'local' })).rev, 2)
  packet = await seal('a', secret, 1, change(234))
  assert.equal((await run(1, { request, choice: 'local' })).choices.length, 2)
  assert.equal(writes, 0)
})
if (process.env.TIGRE_EMULATOR === '1')
  test(
    'Firestore real no emulador: regras, transação concorrente, offline e retorno',
    { timeout: 45000 },
    async (t) => {
      const uid = 'teste-' + crypto.randomUUID()
      function device(user) {
        const app = initializeApp({ projectId: 'demo-tigre' }, crypto.randomUUID())
        const db = getFirestore(app)
        connectFirestoreEmulator(
          db,
          '127.0.0.1',
          8789,
          user
            ? {
                mockUserToken: {
                  sub: user,
                  firebase: { sign_in_provider: 'password', identities: {} },
                },
              }
            : {},
        )
        t.after(async () => {
          await terminate(db)
          await deleteApp(app)
        })
        const ref = doc(db, 'tigre', uid)
        const cloud = {
          scope: uid,
          read: async () => (await getDoc(ref)).data() ?? null,
          write: (a, b) => compareAndSet(ref, a, b),
        }
        let data = null,
          prev = null,
          rev = 0
        return {
          ref,
          cloud,
          edit: (d) => {
            data = d
            rev++
          },
          get: () => data,
          run: (answer) =>
            reconcile(
              cloud,
              secret,
              data,
              rev,
              prev,
              () => true,
              async (d) => {
                data = d
                rev++
              },
              (p) => {
                prev = p
              },
              answer,
            ),
        }
      }
      const pc = device(uid),
        phone = device(uid),
        other = device('outro'),
        anon = device()
      const denied = (e) => e.code === 'permission-denied'
      pc.edit(base)
      const first = await pc.run()
      assert.equal(await pc.run({ request: first, choice: 'local' }), 'ok')
      const one = await phone.cloud.read()
      assert.equal(one.rev, 1)
      assert(!JSON.stringify(one).includes('Teste'))
      await assert.rejects(other.cloud.read(), denied)
      await assert.rejects(anon.cloud.read(), denied)
      await assert.rejects(setDoc(other.ref, { ...one, rev: 2 }), denied)
      await assert.rejects(setDoc(pc.ref, { ...one, rev: 2, name: 'Teste' }), denied)
      await assert.rejects(setDoc(pc.ref, { ...one, rev: 3 }), denied)
      await assert.rejects(deleteDoc(pc.ref), denied)
      const pull = await phone.run()
      assert.equal(await phone.run({ request: pull, choice: 'remote' }), 'ok')
      assert.deepEqual(phone.get(), base)
      const notified = new Promise((res, rej) => {
        const stop = onSnapshot(
          phone.ref,
          (s) => {
            if (s.data()?.rev === 2) {
              stop()
              res()
            }
          },
          rej,
        )
      })
      await disableNetwork(phone.ref.firestore)
      pc.edit(change(5000))
      phone.edit({ ...base, name: 'Celular' })
      assert.equal(await pc.run(), 'ok')
      await enableNetwork(phone.ref.firestore)
      await notified
      assert.equal(await phone.run(), 'ok')
      assert.equal(await pc.run(), 'ok')
      assert.deepEqual(pc.get(), phone.get())
      assert.equal(pc.get().name, 'Celular')
      assert.equal(pc.get().items[0].cents, 5000)
      pc.edit({ ...pc.get(), name: 'A' })
      phone.edit({ ...phone.get(), name: 'B' })
      await pc.run()
      const conflict = await phone.run()
      assert.match(conflict.question, /conflito/)
      assert.equal(await phone.run({ request: conflict, choice: 'remote' }), 'ok')
      assert.equal(phone.get().name, 'A')
      const prev = await pc.cloud.read()
      const packet = await seal(uid, secret, prev.rev + 1, base)
      const result = await Promise.all([
        pc.cloud.write(prev, packet),
        phone.cloud.write(prev, packet),
      ])
      assert.equal(result.filter(Boolean).length, 1)
    },
  )
