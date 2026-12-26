import { normalize, cents, validDate, classify, type Item } from './money'
function splitCSV(s: string, sep: string) {
  let v = '',
    line: string[] = [],
    rows: string[][] = [],
    quote = false
  for (let i = 0; i < s.length; i++) {
    let c = s[i]
    if (c === '"') {
      if (quote && s[i + 1] === '"') {
        v += '"'
        i++
      } else quote = !quote
    } else if (!quote && c === sep) {
      line.push(v.trim())
      v = ''
    } else if (!quote && c === '\n') {
      line.push(v.trim())
      rows.push(line)
      line = []
      v = ''
    } else v += c
  }
  if (v || line.length) rows.push([...line, v.trim()])
  if (quote) throw Error('Verifique as aspas do CSV.')
  return rows
}
export function importCSV(text: string, existing: Item[]) {
  const header = (s: string) =>
    normalize(s)
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
  const rows = splitCSV(text.replace(/^\uFEFF/, ''), text.split('\n')[0].includes(';') ? ';' : ',')
  const keys = rows.shift()?.map(header) || []
  const field = (...choices: string[]) => choices.map((s) => keys.indexOf(s)).find((n) => n >= 0) ?? -1
  const date = field(
    'transaction_date',
    'data_da_transacao',
    'data_de_transacao',
    'data',
    'date',
    'release_date',
    'data_de_liberacao',
    'settlement_date',
  )
  const value = field(
    'settlement_net_amount',
    'valor_liquido',
    'valor_liquido_da_transacao',
    'valor',
    'amount',
    'transaction_net_amount',
    'net_amount',
  )
  const credit = field('net_credit_amount', 'credito_liquido'),
    debit = field('net_debit_amount', 'debito_liquido')
  const desc = field(
    'description',
    'descricao',
    'local',
    'nome',
    'transaction_type',
    'tipo_de_transacao',
    'tipo_da_transacao',
    'record_type',
    'external_reference',
  )
  const cur = field('transaction_currency', 'settlement_currency', 'moeda')
  const id = field('source_id', 'id_da_operacao', 'id')
  if (date < 0 || (value < 0 && (credit < 0 || debit < 0)))
    throw Error(
      'Confira os cabeçalhos do CSV. Use Data, Descrição e Valor ou as colunas do relatório indicadas abaixo.',
    )
  const seen = new Set(existing.map((x) => x.source))
  const items: Item[] = []
  let invalid = 0,
    dupes = 0
  function signed(s = '') {
    return (s.includes('-') ? -1 : 1) * cents(s.replace('-', ''))
  }
  for (const r of rows) {
    if (!r.some(Boolean)) continue
    const d = (r[date] || '').slice(0, 10).replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1')
    const n = value >= 0 ? signed(r[value]) : Math.abs(signed(r[credit])) - Math.abs(signed(r[debit]))
    if (!validDate(d) || !n || (r[cur] && r[cur] !== 'BRL')) {
      invalid++
      continue
    }
    const name = (r[desc] || 'Mercado Pago').slice(0, 96)
    const source = ('mp/' + (r[id] || name) + '/' + r[date] + '/' + n).slice(0, 180)
    if (seen.has(source)) {
      dupes++
      continue
    }
    seen.add(source)
    items.push({
      id: crypto.randomUUID(),
      day: d,
      cents: Math.abs(n),
      paid: true,
      category: n > 0 ? 'Receitas' : classify(name),
      income: n > 0,
      name,
      type: 'Mercado Pago',
      source,
    })
  }
  return { items, invalid, dupes }
}
