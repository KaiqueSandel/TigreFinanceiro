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
      'export * from "./lib/money"; export * from "./lib/salary"; export * from "./lib/csv"; export * as ledger from "./app/api/ledger/route";export * from "./lib/local";export * from "./lib/analysis";export * from "./lib/report"',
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
  applyIncome,
  calculateSalary,
  payroll2026,
  emptySalary,
  baseIncome,
  settleDue,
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
  assert.deepEqual(
    [x.free, x.income, x.spent, x.used, x.debt],
    [304000, 800000, 496000, 62, 146780],
  )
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

test('Brazilian chat scheduling separates money from dates and accepts description-free requests', () => {
  const d = '2026-12-26'
  const row = parseLine('Agende uma saída de 150 reais para o dia 30', d)
  assert.deepEqual(
    [row.income, row.name, row.cents, row.day, row.paid, row.scheduled],
    [false, 'Saída agendada', 15000, '2026-12-30', false, true],
  )
  for (const [command, name, amount, day, income] of [
    ['Agende uma entrada de 300 pra amanhã', 'Entrada agendada', 30000, '2026-12-27', true],
    [
      'Agende uma saída de R$ 1.234,50 de aluguel pro dia 30',
      'Aluguel',
      123450,
      '2026-12-30',
      false,
    ],
    ['vou receber 85,40 de freela dia 5', 'Freela', 8540, '2027-01-05', true],
    ['Vou pagar 50 de internet em 04/01', 'Internet', 5000, '2027-01-04', false],
    ['Programar entrada de 10 de bônus para o dia 3 de janeiro', 'Bônus', 1000, '2027-01-03', true],
    ['agendar despesa de 120 no mercado daqui a 7 dias', 'Mercado', 12000, '2027-01-02', false],
    ['Agende para o dia 30/12/2026 uma saída de 25', 'Saída agendada', 2500, '2026-12-30', false],
    [
      'Agende uma entrada de 40 dia 30 do mês que vem',
      'Entrada agendada',
      4000,
      '2027-01-30',
      true,
    ],
    ['Vai entrar 250 de freela amanhã', 'Freela', 25000, '2026-12-27', true],
    ['Entrada de 100 depois de amanhã', 'Entrada agendada', 10000, '2026-12-28', true],
  ]) {
    const x = parseLine(command, d)
    assert.deepEqual(
      [x?.name, x?.cents, x?.day, x?.income, x?.scheduled],
      [name, amount, day, income, true],
      command,
    )
  }
  assert.equal(parseLine('Agende saída de 5 para amanhã', '2028-02-28').day, '2028-02-29')
  assert.equal(parseLine('Agende entrada de 5 para amanhã', '2026-12-31').day, '2027-01-01')
})
test('Incomplete, invalid, ambiguous or past schedules do not charge today', () => {
  for (const raw of [
    'Agende uma saída de 100',
    'Agende uma saída dia 30',
    'Agende entrada de 100 ontem',
    'Agende uma saída de 100 dia 32',
    'Agende entrada de 100 para hoje',
    'Agende uma entrada de 100 para 05/12/2026',
    'Agende entrada de 1 para 31/02/2027',
    'Agende saída de 100 e 200 amanhã',
    'Agende saída de 100 amanhã 30/12',
    'Agende saída e entrada de 100 para amanhã',
    'Agende uma entrada de 0 dia 29',
    'Agende uma saída de 100 todo dia 5',
    'Agende uma saída de 200 dia 30 dia 31',
    'Agende uma saída de 1 para 01/02/27',
    'Agende para amanhã',
    'agende entrada de 1 para dia 30/13',
  ])
    assert.equal(parseLine(raw, '2026-12-26'), null, raw)
})
test('Day changes settle only scheduled entries, exactly once, preserving balances, IDs and fixed income', () => {
  const day = '2026-12-26'
  const items = [
    'Agende uma saída de 150 dia 28',
    'Agende uma entrada de 50 para dia 30',
    'Agende uma saída de 90 dia 4',
  ].map((s, i) => ({ ...parseLine(s, day), id: String(i) }))
  const manual = { ...fixture.items[1], id: 'm', cents: 10000, paid: false, day: '2026-12-28' }
  const inst = { ...manual, id: 'i', cents: 2500, group: 'plan', bought: day, index: 1, count: 2 }
  const db = validate({
    name: 'Teste',
    incomes: { '2026-12': 100000 },
    items: [...items, manual, inst],
  })
  const t = (d) => {
    const a = totals(d, '2026-12')
    return [a.available, a.free, a.income, a.scheduledOut, a.scheduledIn, a.debt]
  }
  assert.equal(settleDue(db, day), db)
  assert.deepEqual(t(db), [87500, 77500, 100000, 15000, 5000, 27500])
  const dec28 = settleDue(db, '2026-12-28')
  assert.deepEqual(t(dec28), [72500, 77500, 100000, 0, 5000, 12500])
  assert.equal(settleDue(dec28, '2026-12-28'), dec28)
  const dec30 = settleDue(dec28, '2026-12-30')
  assert.deepEqual(t(dec30), [77500, 77500, 105000, 0, 0, 12500])
  assert.deepEqual(
    dec30.items.map((x) => x.paid),
    [true, true, false, false, false],
  )
  const reopen = settleDue(db, '2027-01-07')
  assert.equal(reopen.items.length, 5)
  assert.deepEqual(
    reopen.items.map((x) => x.id),
    db.items.map((x) => x.id),
  )
  assert.deepEqual(
    reopen.items.map((x) => x.day),
    db.items.map((x) => x.day),
  )
  assert.deepEqual(
    reopen.items.map((x) => x.paid),
    [true, true, true, false, false],
  )
  assert.deepEqual(reopen, settleDue(dec30, '2027-01-07'))
  assert.equal(totals(reopen, '2027-01').available, 91000)
  assert.equal(totals(reopen, '2027-02').income, 100000)
  assert.deepEqual(reopen.incomes, db.incomes)
  assert.throws(() => validate({ ...db, items: [{ ...items[0], paid: true }] }))
  assert.throws(() => validate({ ...db, items: [{ ...inst, scheduled: true }] }))
})
test('Rescheduling and cancellation only affect the selected entry and projection', () => {
  const entry = { ...parseLine('Agende entrada de 90 para dia 27', '2026-12-26'), id: 'op' }
  const db = { name: 'X', incomes: { '2026-12': 100000 }, items: [entry] }
  const moved = { ...db, items: [{ ...entry, day: '2027-01-02', cents: 8000 }] }
  assert.equal(totals(db, '2026-12').free, 109000)
  assert.equal(totals(moved, '2026-12').free, 100000)
  assert.equal(totals(moved, '2027-01').free, 108000)
  assert.equal(settleDue(moved, '2026-12-28').items[0].paid, false)
  assert.equal(
    totals(settleDue({ ...moved, items: [] }, '2027-01-05'), '2027-01').available,
    100000,
  )
})
test('Saved and restored schedules retain their due date and work offline after a missed day', async () => {
  const entry = { ...parseLine('Agende entrada de 12,34 para amanhã', today), id: 'future' }
  const db = { ...fixture, items: [entry, ...fixture.items] }
  const active = await readLocal()
  await writeLocal(db, active.rev)
  const loaded = (await readLocal()).data
  assert.deepEqual(loaded, db)
  const copy = await restore(await backup(loaded, 'teste-2026-local'), 'teste-2026-local')
  assert.deepEqual(copy, db)
  assert.equal(totals(settleDue(copy, '2026-12-22'), '2026-12').extra, 1234)
  const pdf = await reportPDF(copy, '2026-12', today, true)
  if (process.env.PDF_SCHEDULE) writeFileSync(process.env.PDF_SCHEDULE, pdf)
  assert.ok(pdf.length > 1000)
})

const calc = (values, period = '2026-12') => calculateSalary({ ...emptySalary, ...values }, period)
test('INSS 2026 truncates each band, including at the contribution cap', () => {
  for (const [gross, inss] of [
    [1, 0],
    [162100, 12157],
    [290284, 23693],
    [435427, 41110],
    [500000, 50150],
    [847555, 98807],
    [950000, 98807],
  ])
    assert.equal(payroll2026(gross, 0).inss, inss)
})
test('IRRF 2026 uses the better deduction, reduction on gross and waiver of small retentions', () => {
  assert.equal(payroll2026(500000, 0).irrf, 0)
  assert.equal(payroll2026(500000, 0).simplified, true)
  assert.equal(payroll2026(500001, 0).irrf, 0)
  assert.equal(payroll2026(502000, 0).waived, true)
  assert.deepEqual(payroll2026(600000, 0), {
    inss: 64150,
    taxable: 535850,
    simplified: false,
    reduction: 17975,
    irrf: 38511,
    waived: false,
  })
  assert.equal(payroll2026(600000, 2).irrf, 28083)
  assert.equal(payroll2026(735000, 0).reduction, 0)
  assert.equal(payroll2026(735001, 0).reduction, 0)
  assert.equal(payroll2026(1200000, 0).irrf, 211955)
})
test('Transport uses actual cost or the basic salary cap, other deductions do not reduce tax', () => {
  const draft = { gross: '6.000,00', useVT: true, basic: '5000', vtCost: '420', other: '32.01' }
  const r = calc(draft).result
  assert.equal(r.transport, 30000)
  assert.equal(r.irrf, 38511)
  assert.equal(r.net, 464138)
  assert.equal(calc({ ...draft, vtCost: '92,64' }).result.transport, 9264)
  assert.equal(calc({ ...draft, basic: '' }).result.transport, 36000)
  assert.equal(calc({ ...draft, useVT: false }).result.transport, 0)
})
test('Payslip preserves actual withholding, including zero, and works outside 2026', () => {
  const draft = {
    gross: '3.000,00',
    manual: true,
    inss: '251,91',
    irrf: '0',
    transport: '102.18',
    other: '13,49',
  }
  assert.equal(calc(draft, '2027-01').result.net, 263242)
  assert.ok(calc({ gross: '3100' }, '2027-01').error)
  assert.ok(calc({ ...draft, irrf: '' }).error)
  assert.equal(calc({ ...draft, inss: '0,00', irrf: '2,90' }).result.irrf, 290)
})
test('Invalid amounts, excessive discounts and malformed dependent counts cannot be applied', () => {
  for (const bad of [
    { gross: '0' },
    { gross: '-33' },
    { gross: 'abc' },
    { other: '-5' },
    { other: '3,424' },
    { dependents: '2.5' },
    { other: '3000' },
    { useVT: true, vtCost: '' },
    { useVT: true, basic: '5001', vtCost: '100' },
    { manual: true, inss: 'n/a', irrf: '0' },
  ])
    assert.ok(calc({ gross: '3000', ...bad }).error)
  assert.throws(() => applyIncome(null, 'Teste', '2026-12', 0))
  assert.throws(() => applyIncome(null, 'Teste', '2026-13', 1500))
})
test('New profile contains only the final net income with no extra transaction or payroll details', () => {
  const { net } = calc({ gross: '3500' }).result
  const data = validate(applyIncome(null, ' Exemplo ', '2026-12', net))
  assert.deepEqual(data, { name: 'Exemplo', items: [], incomes: { '2026-12': 319142 } })
  assert.equal(totals(data, '2026-12').limit, 255313)
})
test('Editing an existing profile keeps prior income, future raises, schedules, limits, backup and report', async () => {
  const before = validate({
    ...fixture,
    incomes: { '2026-11': 300000, '2027-02': 380000 },
    items: [
      ...fixture.items,
      { ...parseLine('Agende uma saída de 90 para amanhã', today), id: 'future-salary' },
    ],
  })
  const snapshot = structuredClone(before)
  const changed = validate(applyIncome(before, before.name, '2026-12', 319142))
  assert.deepEqual(before, snapshot)
  assert.deepEqual(changed, { ...before, incomes: { ...before.incomes, '2026-12': 319142 } })
  assert.equal(baseIncome(changed, '2026-11'), 300000)
  assert.equal(baseIncome(changed, '2027-01'), 319142)
  assert.equal(baseIncome(changed, '2027-02'), 380000)
  assert.equal(baseIncome(applyIncome(before, before.name, '2026-11', 310000), '2026-10'), 300000)
  assert.equal(totals(changed, '2026-12').scheduledOut, 9000)
  assert.equal(totals(changed, '2026-12').free - totals(before, '2026-12').free, 19142)
  assert.deepEqual(
    await restore(await backup(changed, 'backup-local-22'), 'backup-local-22'),
    changed,
  )
  const pdf = await reportPDF(changed, '2026-12', today, true)
  if (process.env.PDF_SALARY) writeFileSync(process.env.PDF_SALARY, pdf)
  assert.ok(pdf.length > 1000)
})
