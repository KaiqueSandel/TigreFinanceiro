import 'fake-indexeddb/auto'
import { writeFileSync } from 'node:fs'
// Run with node tests/checks.mjs on Node 24. No credentials or external services.
import { build } from 'esbuild'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { test } from 'node:test'

const bundled = await build({
  stdin: {
    contents:
      'export * from "./lib/money"; export * from "./lib/csv"; export * as ledger from "./app/api/ledger/route";export * from "./lib/local";export * from "./lib/analysis";export * from "./lib/report"',
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  plugins: [
    {
      name: 'test-bindings',
      setup(build) {
        build.onResolve({ filter: /^cloudflare:workers$|^@\/app\/chatgpt-auth$/ }, (args) => ({
          path: args.path,
          namespace: 'test',
        }))
        build.onLoad({ filter: /.*/, namespace: 'test' }, () => ({
          contents:
            'export const env=globalThis.testEnv; export const getChatGPTUser=()=>globalThis.testUser',
        }))
      },
    },
  ],
})
const db = new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_wise_paibok.sql', 'utf8'))
globalThis.testEnv = {
  DB: {
    prepare: (sql) => ({
      bind: (...args) => ({
        first: () => db.prepare(sql).get(...args),
        run: () => ({ meta: db.prepare(sql).run(...args) }),
      }),
    }),
  },
}
const {
  parseLine,
  cents,
  deleteMatch,
  shift,
  schedule,
  sample,
  totals,
  importCSV,
  ledger,
  writeLocal,
  readLocal,
  validate,
  backup,
  restore,
  analyze,
  contribution,
  forecast,
  reportPDF,
} = await import(
  'data:text/javascript;base64,' + Buffer.from(bundled.outputFiles[0].contents).toString('base64')
)
const today = '2026-12-20'
const fixture = sample(today)
test('Portuguese expense and income messages, both decimal separators and date handling', () => {
  const x = parseLine('gastei 45.90 no supermercado. ', today)
  assert.deepEqual(
    [x.name, x.cents, x.category, x.income, x.paid],
    ['Supermercado', 4590, 'Alimentação', false, true],
  )
  assert.equal(parseLine('Recebi R$ 1.245,70 de freela', today).cents, 124570)
  assert.equal(parseLine('Recebi 200 de freela ontem', today).income, true)
  assert.equal(parseLine('Uber 32,50 ontem', '2026-01-01').day, '2025-12-31')
  assert.equal(parseLine('Paguei 20 reais na padaria dia 03/12', today).day, '2026-12-03')
  assert.equal(parseLine('Gastei 19,10 na 99', today).category, 'Transporte')
  assert.equal(parseLine('luz 150 amanhã', today).paid, false)
  assert.equal(parseLine('gastei 300 no mercado 31/02/2026', today), null)
  assert.equal(parseLine('padaria 10 e café 8', today), null)
  assert.equal(parseLine('gastei 45', today), null)
  assert.equal(cents('1.234.567,89'), 123456789)
  assert.equal(cents('0,01'), 1)
})
test('Delete commands select the right item and leave unrelated messages alone', () => {
  assert.equal(deleteMatch('Excluir o último lançamento', fixture.items)[0].id, fixture.items[0].id)
  assert.equal(deleteMatch('apagar supermercado 245,90', fixture.items).length, 1)
  assert.equal(deleteMatch('Excluir 7,80', fixture.items).length, 0)
  assert.equal(deleteMatch('paguei 7,80 na padaria', fixture.items), null)
})
test('Month boundaries, leap years, 31st and exact cent allocation', () => {
  assert.equal(shift('2026-12-31', 2), '2027-02-28')
  assert.equal(shift('2024-01-31', 1), '2024-02-29')
  const rows = schedule('2026-01-31', 3, 100000, false)
  assert.deepEqual(
    rows.map((x) => x.day),
    ['2026-01-31', '2026-02-28', '2026-03-31'],
  )
  assert.deepEqual(
    rows.map((x) => x.cents),
    [33334, 33333, 33333],
  )
  assert.equal(rows.filter((x) => x.day >= '2026-02-28').length, 2)
  for (const count of [2, 3, 7, 12, 60, 120, 360, 600]) {
    const s = schedule('2026-01-31', count, 1799999, false)
    assert.equal(
      s.reduce((a, x) => a + x.cents, 0),
      1799999,
    )
    assert.ok(s.every((x, i) => !i || x.day > s[i - 1].day))
  }
})
test('Paid and pending amounts, income effective dates and thresholds', () => {
  const x = totals(fixture, '2026-12')
  assert.deepEqual([x.free, x.income, x.spent, x.used, x.debt], [304000, 800000, 496000, 62, 146780])
  for (const [value, state] of [
    [699, 'Sob controle'],
    [700, 'Atenção'],
    [799, 'Atenção'],
    [800, 'Limite atingido'],
    [1000, 'Renda esgotada'],
    [1200, 'Renda esgotada'],
  ]) {
    const row = { ...fixture.items[0], cents: value, paid: false }
    const data = { items: [row], incomes: { '2026-02': 1000, '2027-01': 2000 } }
    assert.equal(totals(data, '2026-12').health, state)
    row.paid = true
    assert.equal(totals(data, '2026-12').free, 1000 - value)
    assert.equal(totals(data, '2026-12').debt, 0)
    assert.equal(totals(data, '2027-01').free, 2000)
  }
})
const csv =
  'SOURCE_ID;TRANSACTION_DATE;TRANSACTION_TYPE;SETTLEMENT_NET_AMOUNT;TRANSACTION_CURRENCY\n10;2026-01-01T10:00:00Z;SETTLEMENT;70.15;BRL\n11;2026-01-02;WITHDRAWAL;-20.30;BRL\n12;2026-03-03;WITHDRAWAL;-13.30;USD'
test('Portuguese CSV and Mercado Pago CSV with duplicate detection', () => {
  const result = importCSV(csv, [])
  assert.deepEqual(
    result.items.map((x) => [x.income, x.cents]),
    [
      [true, 7015],
      [false, 2030],
    ],
  )
  assert.equal(result.invalid, 1)
  assert.equal(importCSV(csv, result.items).dupes, 2)
  assert.equal(
    importCSV('Data;Descrição;Valor\n22/01/2026;"Loja; teste";-12,35', []).items[0].cents,
    1235,
  )
  assert.throws(() => importCSV('a,b,c\n1,2,3', []))
})
test('V1 history is read-only and requires an explicit owner request', async () => {
  const req = new Request('https://tigre.test/api/ledger', { headers: { 'X-Tigre-Migrate': '1' } })
  assert.equal(ledger.POST, undefined)
  globalThis.testUser = null
  assert.equal((await ledger.GET(req)).status, 403)
  globalThis.testUser = { userId: 'A' }
  db.prepare('insert into accounts (owner,revision,ledger) values (?,1,?)').run(
    'A',
    JSON.stringify(fixture),
  )
  assert.equal((await ledger.GET(new Request('https://tigre.test/api/ledger'))).status, 403)
  assert.deepEqual((await (await ledger.GET(req)).json()).data, fixture)
  globalThis.testUser = { userId: 'B' }
  assert.equal((await (await ledger.GET(req)).json()).data, null)
})
test('IndexedDB persistence, backup rotation and two-window conflicts', async () => {
  assert.equal(await readLocal(), null)
  assert.equal(await writeLocal(fixture, 0), 1)
  assert.deepEqual((await readLocal()).data, fixture)
  await assert.rejects(() => writeLocal(fixture, 0), /Outra janela/)
  const edited = { ...fixture, items: fixture.items.slice(1) }
  assert.equal(await writeLocal(edited, 1), 2)
  assert.deepEqual((await readLocal()).data, edited)
  assert.deepEqual((await readLocal(true)).data, fixture)
  assert.throws(() => validate({ ...fixture, incomes: {} }))
  assert.throws(() => validate({ ...fixture, items: [fixture.items[0], fixture.items[0]] }))
})
test('Portable backups preserve income, series, goals, limits and extra rules; invalid files are rejected', async () => {
  const data = { ...fixture, watch: ['cafe'] }
  const password = 'senha-ficticia-123'
  const encoded = await backup(data, password)
  assert.ok(!encoded.includes('Supermercado'))
  assert.deepEqual(await restore(encoded, password), data)
  await assert.rejects(() => restore(encoded, 'senha-errada'))
  await assert.rejects(() => restore(encoded.slice(0, -1), password))
})
test('Report groups expenses, excludes income, detects skins, aggregates repeat merchants', () => {
  const x = parseLine('gastei 29,90 em skin no jogo', today)
  assert.equal(x.category, 'Jogos')
  const db = {
    ...fixture,
    items: [
      { ...x, id: 'a' },
      { ...x, id: 'b', name: x.name.toUpperCase() },
      { ...x, id: 'c', income: true },
      { ...x, id: 'd', name: 'Skin care' },
      { ...x, id: 'e', name: 'Doce', category: 'Outros' },
    ],
    watch: ['doce'],
  }
  db.items[3].category = 'Saúde'
  const a = analyze(db, '2026-12', today)
  assert.equal(a.stores[0].amount, 5980)
  assert.equal(a.warnings[0].amount, 5980)
  assert.equal(a.t.spent, 11960)
  assert.equal(a.t.income, 802990)
  assert.equal(a.comparison, null)
  assert.equal(a.trend.length, 6)
  assert.equal(a.warnings[1].amount, 2990)
  assert.equal(analyze(fixture, '2026-12', today).flagged, 13980)
})
test('Installment simulation preserves cents and accounts for prior commitments', () => {
  const f = forecast(fixture, '2026-12-31', 3, 600001)
  assert.equal(f[0].headroom, -56001)
  assert.equal(f[2].day, '2027-02-28')
  assert.equal(
    f.reduce((a, b) => a + b.cents, 0),
    600001,
  )
  assert.equal(contribution(fixture.goal, today), 50000)
})
test('PDF detailed, multi-page, accented names, empty month and long input', async () => {
  const pdf = await reportPDF(fixture, '2026-12', today, true)
  assert.equal(new TextDecoder().decode(pdf.slice(0, 4)), '%PDF')
  if (process.env.PDF_SAMPLE) writeFileSync(process.env.PDF_SAMPLE, pdf)
  for (const items of [
    [],
    Array.from({ length: 200 }, (_, i) => ({
      ...fixture.items[0],
      name: 'Café ☕ ' + String(i) + 'x'.repeat(80),
      id: String(i),
    })),
  ]) {
    assert.ok((await reportPDF({ ...fixture, items }, '2026-12', today, true)).length > 1000)
  }
})
test('Windows bridge protocol, native acknowledgement, restore point and exported bytes', async () => {
  const src = await build({
    entryPoints: ['lib/local.ts'],
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
  })
  const listeners = new Set()
  let current = null,
    previous = null,
    exported
  const webview = {
    addEventListener: (k, f) => listeners.add(f),
    removeEventListener: (k, f) => listeners.delete(f),
    postMessage: (msg) => {
      assert.match(msg, /^[a-f0-9-]{36}\|/)
      let cmd = msg.slice(37),
        result = '!Comando inesperado'
      if (cmd === 'read') result = JSON.stringify(current)
      if (cmd === 'previous') result = JSON.stringify(previous)
      if (cmd.startsWith('save ')) {
        const prefix = 'save ' + (current?.rev ?? 0) + ' '
        if (!cmd.startsWith(prefix)) result = '!Os dados mudaram.'
        else {
          const json = cmd.slice(prefix.length)
          assert.ok(json.startsWith('{"rev":'))
          previous = current
          current = JSON.parse(json)
          result = 'ok'
        }
      }
      if (cmd.startsWith('export ')) {
        exported = cmd.slice(7)
        result = 'ok'
      }
      for (const f of listeners) f({ data: msg.slice(0, 37) + result })
    },
  }
  globalThis.location = { origin: 'https://tigre.invalid' }
  globalThis.window = { chrome: { webview } }
  try {
    const desktop = await import(
      'data:text/javascript;base64,' + Buffer.from(src.outputFiles[0].contents).toString('base64')
    )
    assert.equal(desktop.desktop, true)
    assert.equal(await desktop.readLocal(), null)
    await desktop.writeLocal(fixture, 0)
    assert.deepEqual((await desktop.readLocal()).data, fixture)
    await assert.rejects(() => desktop.writeLocal(fixture, 0), /mudaram/)
    await desktop.writeLocal({ ...fixture, name: 'Segundo' }, 1)
    assert.deepEqual((await desktop.readLocal(true)).data, fixture)
    const bytes = await reportPDF(fixture, '2026-12', today, true)
    await desktop.exportWindows(new Blob([bytes]), 'Tigre-2026-12.pdf')
    assert.equal(exported, 'Tigre-2026-12.pdf|' + Buffer.from(bytes).toString('base64'))
    assert.equal(listeners.size, 0)
  } finally {
    delete globalThis.window
    delete globalThis.location
  }
})
