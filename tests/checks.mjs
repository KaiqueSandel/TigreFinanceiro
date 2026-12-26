// Run with node tests/checks.mjs on Node 24. No credentials or external services.
import { build } from 'esbuild'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { test } from 'node:test'

const bundled = await build({
  stdin: {
    contents:
      'export * from "./lib/money"; export * from "./lib/csv"; export * as ledger from "./app/api/ledger/route";export * as mp from "./app/api/mercadopago/route"',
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
const { parseLine, cents, deleteMatch, shift, schedule, sample, totals, importCSV, ledger, mp } =
  await import(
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
const origin = 'https://example.test'
const req = (rev, data, o = origin) =>
  new Request(origin + '/api/ledger', {
    method: 'POST',
    body: JSON.stringify({ rev, data }),
    headers: { 'Content-Type': 'application/json', 'X-Tigre': '1', origin: o },
  })
test('Storage uses the signed-in account, validates income, rejects stale revisions', async () => {
  globalThis.testUser = null
  assert.equal((await ledger.POST(req(0, fixture))).status, 401)
  globalThis.testUser = { userId: 'A' }
  assert.equal((await ledger.POST(req(0, fixture, 'https://other.test'))).status, 403)
  assert.equal((await ledger.POST(req(0, { ...fixture, incomes: { '2026-12': 0 } }))).status, 400)
  assert.equal((await ledger.POST(req(0, { ...fixture, incomes: {} }))).status, 400)
  assert.equal((await ledger.POST(req(0, fixture))).status, 200)
  assert.equal((await ledger.POST(req(0, fixture))).status, 409)
  assert.deepEqual((await (await ledger.GET()).json()).data, fixture)
  const next = { ...fixture, items: fixture.items.slice(1) }
  assert.equal((await ledger.POST(req(1, next))).status, 200)
  assert.equal((await ledger.POST(req(1, fixture))).status, 409)
  globalThis.testUser = { userId: 'B' }
  assert.equal((await (await ledger.GET()).json()).data, null)
  globalThis.testUser = { userId: 'A' }
  assert.deepEqual((await (await ledger.GET()).json()).data, next)
})
test('Only a linked owner can read the allowed Mercado Pago report (mock provider)', async () => {
  const old = globalThis.fetch
  const r = new Request(origin + '/api/mercadopago?id=131')
  globalThis.testEnv.MP_ACCESS_TOKEN = 'test'
  globalThis.testEnv.MP_TIGRE_USER_ID = 'A'
  globalThis.testUser = { userId: 'B' }
  let calls = 0
  globalThis.fetch = async (url) => {
    calls++
    assert.ok(url.startsWith('https://api.mercadopago.com/v1/account/settlement_report/'))
    if (url.endsWith('/list'))
      return Response.json([
        { id: 131, file_name: 'report.csv', begin_date: '2026-01-01', end_date: '2026-02-01' },
      ])
    return new Response(csv)
  }
  try {
    assert.equal((await (await mp.GET(r)).json()).ready, false)
    assert.equal(calls, 0)
    globalThis.testUser = { userId: 'A' }
    assert.equal((await (await mp.GET(r)).json()).items.length, 2)
    assert.equal(calls, 2)
  } finally {
    globalThis.fetch = old
  }
})
