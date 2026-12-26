export type Item = {
  id: string
  name: string
  cents: number
  day: string
  category: string
  type: string
  paid: boolean
  income: boolean
  bought?: string
  group?: string
  index?: number
  count?: number
  source?: string
}
export type Ledger = {
  name: string
  incomes: Record<string, number>
  items: Item[]
  limits?: Record<string, Record<string, number>>
  watch?: string[]
  goal?: { name: string; target: number; saved: number; end: string }
}
export const kinds: Record<string, string> = {
  'Despesa comum': 'Outros',
  'Fatura do cartão': 'Cartão',
  'Compra parcelada': 'Compras',
  Empréstimo: 'Dívidas',
  'Empréstimo informal (agiota)': 'Dívidas',
  Financiamento: 'Dívidas',
  Aluguel: 'Moradia',
  Condomínio: 'Moradia',
  'Energia elétrica': 'Moradia',
  Água: 'Moradia',
  Internet: 'Moradia',
  Gás: 'Moradia',
  Telefone: 'Moradia',
  Supermercado: 'Alimentação',
  Transporte: 'Transporte',
  'Plano de saúde': 'Saúde',
  'Mensalidade escolar': 'Educação',
  Assinatura: 'Lazer',
  'Jogos e itens virtuais': 'Jogos',
  'Tarifas e juros': 'Dívidas',
  Impostos: 'Outros',
  Boleto: 'Outros',
  Pix: 'Outros',
  'Outra conta': 'Outros',
}
export const colors: Record<string, string> = {
  Moradia: '#955bff',
  Alimentação: '#ff70b8',
  Transporte: '#41d6c0',
  Compras: '#ffa961',
  Lazer: '#62a1ff',
  Jogos: '#c58bfa',
  Saúde: '#ec7d64',
  Dívidas: '#f67890',
  Cartão: '#6d96fa',
  Educação: '#ddbc57',
  Outros: '#747eef',
  Receitas: '#43dcb1',
}
export const names = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]
export function today(d = new Date()) {
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
}
export function pad(n: number) {
  return String(n).padStart(2, '0')
}
export function validDate(s: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    s >= '1900-01-01' &&
    s <= '2199-12-31' &&
    today(new Date(s + 'T12:00:00')) === s
  )
}
export function shift(s: string, n: number) {
  const [y, m, d] = s.split('-').map(Number)
  const last = new Date(y, m + n, 0, 12)
  return today(new Date(y, m - 1 + n, Math.min(d || 1, last.getDate()), 12))
}
export function days(s: string, n: number) {
  const d = new Date(s + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return today(d)
}
export const month = (s: string) => s.slice(0, 7)
export const label = (s: string) => names[Number(s.slice(5, 7)) - 1] + ' ' + s.slice(0, 4)
export const shortDate = (s: string) =>
  s.slice(8) + ' ' + names[Number(s.slice(5, 7)) - 1].slice(0, 3).toLowerCase()
export const dateBR = (s: string) => s.split('-').reverse().join('/')
export const cash = (n: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n / 100)
export function cents(s: string) {
  let v = s
    .trim()
    .replace(/^R\$\s*/i, '')
    .replace(/\s/g, '')
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(v)) v = v.replace(/\./g, '')
  if (!/^\d{1,10}([.,]\d{1,2})?$/.test(v)) return 0
  return Math.round(Number(v.replace(',', '.')) * 100)
}
export const normalize = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
export const asc = (a: Item, b: Item) => a.day.localeCompare(b.day)
export const sum = (items: Item[]) => items.reduce((t, i) => t + i.cents, 0)
export function baseIncome(data: Ledger, m: string) {
  const periods = Object.keys(data.incomes).sort()
  return data.incomes[periods.filter((p) => p <= m).pop() || periods[0]] || 0
}
export function totals(data: Ledger, m: string) {
  const items = data.items.filter((x) => month(x.day) === m).sort((a, b) => asc(b, a))
  const expenses = items.filter((x) => !x.income)
  const extra = sum(items.filter((x) => x.income && x.paid))
  const income = baseIncome(data, m) + extra
  const debt = sum(expenses.filter((x) => !x.paid))
  const spent = sum(expenses)
  const used = (spent * 100) / income
  return {
    items,
    expenses,
    income,
    extra,
    debt,
    spent,
    free: income - spent,
    used,
    limit: Math.floor(income * 0.8),
    health:
      used >= 100
        ? 'Renda esgotada'
        : used >= 80
          ? 'Limite atingido'
          : used >= 70
            ? 'Atenção'
            : 'Sob controle',
  }
}
export function classify(input: string) {
  const s = normalize(input)
  const cats: [string, RegExp][] = [
    [
      'Jogos',
      /\b(skins?(?! care\b)|robux|steam|valorant|fortnite|free fire|diamantes no jogo|riot points|v[- ]?bucks|passe de batalha|loot ?box(es)?|jogos? online|itens? virtuais?|coins? no jogo|gacha)\b/,
    ],
    ['Dívidas', /\b(juros|multa|rotativo|agiota|cheque especial)\b/],
    [
      'Alimentação',
      /supermercado|mercad(inho|o)(?! pago| livre)|atacadao|atacarejo|ifood|restaurante|padaria|lanche|almoco|jantar|pizza|hamburg|feira|cafe|comida|acougue|hortifruti|sushi|sorvete|mcdonald/,
    ],
    [
      'Transporte',
      /\b99\b|uber|gasolina|combustivel|onibus|metro\b|taxi|passagem|posto |estacionamento|pedagio|diesel/,
    ],
    [
      'Moradia',
      /aluguel|energia|luz\b|agua|condominio|internet|telefone|conta de gas|moradia|sabesp|enel/,
    ],
    ['Saúde', /farma|drogaria|hospital|medico|consulta|remedio|plano de saude|dentista/],
    ['Lazer', /netflix|cinema|spotify|show\b|viagem|ingresso|teatro|streaming|lazer/],
    [
      'Compras',
      /loja|shopping|mercado livre|shopee|amazon|tenis|celular|notebook|roupa|camisa|sapato|magalu/,
    ],
    ['Educação', /curso|escola|mensalidade|livro|faculdade/],
    ['Cartão', /fatura|cartao/],
    ['Dívidas', /emprestimo|financiamento|agiota/],
  ]
  return cats.find(([, r]) => r.test(s))?.[0] || 'Outros'
}
export function parseLine(raw: string, now: string) {
  let s = raw.trim()
  let day = now
  const date = s.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/)
  if (date) {
    day = (date[3] || now.slice(0, 4)) + '-' + pad(+date[2]) + '-' + pad(+date[1])
    s = s.replace(date[0], ' ')
  }
  if (!validDate(day)) return null
  if (/\bontem\b/i.test(s)) day = days(now, -1)
  if (/\bamanha\b/.test(normalize(s))) day = days(now, 1)
  const income = /\b(recebi|ganhei|entrou|salario|receita|entrada|depositei)\b/.test(normalize(s))
  const amounts = Array.from(s.matchAll(/(?:R\$\s*)?\d+(?:\.\d{3})*(?:[,.]\d{1,2})?/gi))
  const fare = amounts.length === 2 && /\b(?:na|no|com|de)\s+99\b|^99\s+/i.test(s)
  const a = amounts.find((v) => /R\$/i.test(v[0])) || amounts.find((v) => !fare || v[0] !== '99')
  if (!a || (amounts.length > 1 && !fare)) return null
  const value = cents(a[0])
  if (!value) return null
  s = (s.slice(0, a.index) + ' ' + s.slice(a.index! + a[0].length))
    .replace(
      /\b(gastei|gasto|gastos|comprei|paguei|pagamento|despesa|recebi|ganhei|saiu|entrou|entrada|receita|depositei|ontem|hoje|reais|real|dinheiro|valor|foi|dia)\b|amanh[ãa]/gi,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[\s.,:;!+-]+|[\s.,:;!+-]+$/g, '')
    .replace(/^((?:no|na|nos|nas|em|de|do|da|um|uma|com|a|o|ao|para|por|pelo|pela|pro|pra) )+/i, '')
    .replace(/ (em|de|do|da|com|por|para|no|na)$/i, '')
    .trim()
  if (!s || s.length > 96 || /^(em|no|na|de|do|da|com)$/i.test(s)) return null
  return {
    name: s[0].toUpperCase() + s.slice(1),
    cents: value,
    day,
    income,
    category: income ? 'Receitas' : classify(s),
    paid: day <= now,
    type: income ? 'Receita extra' : 'Despesa comum',
  }
}
export function deleteMatch(raw: string, items: Item[]) {
  const s = normalize(raw).replace(
    /^(?:por favor )?(?:(?:eu )?quero )?(?:exclu\w+|apaga\w*|apague|delet\w+|remov\w+|cancel\w+)\b/,
    '',
  )
  if (s === normalize(raw)) return null
  const last = /\b(ultimo|ultima)\b/.test(s)
  const money = s.match(/(?:r\$\s*)?\d+(?:\.\d{3})*(?:[.,]\d{1,2})?/)
  const q = s
    .replace(money?.[0] || '\0', '')
    .replace(
      /\b(ultimo|ultima|gasto|conta|despesa|lancamento|compra|registro|reais|a|o|na|no|do|da|de|em|com|meu|minha|por favor)\b/g,
      ' ',
    )
    .replace(/[?!.,]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!q && !last && !money) return []
  const found = items.filter(
    (x) => (!money || x.cents === cents(money[0])) && normalize(x.name + ' ' + x.category).includes(q),
  )
  return last ? found.slice(0, 1) : found
}
export function schedule(first: string, count: number, amount: number, each: boolean) {
  const base = Math.floor(amount / count),
    remainder = amount % count
  return Array.from({ length: count }, (_, i) => ({
    day: shift(first, i),
    cents: each ? amount : base + (i < remainder ? 1 : 0),
  }))
}
export function sample(now: string): Ledger {
  let n = 0
  const items: Item[] = []
  function push(
    name: string,
    value: number,
    day: string,
    category: string,
    paid: boolean,
    type = 'Despesa comum',
    more: Partial<Item> = {},
  ) {
    items.push({
      id: 'sample-' + ++n,
      name,
      cents: Math.round(value * 100),
      day,
      category,
      paid,
      type,
      income: false,
      ...more,
    })
  }
  const ago = (n: number) => days(now, -Math.min(n, Number(now.slice(8)) - 1))
  const due = (n: number) =>
    days(now, Math.min(n, new Date(+now.slice(0, 4), +now.slice(5, 7), 0).getDate() - +now.slice(8)))
  push('Supermercado', 245.9, now, 'Alimentação', true)
  push('Uber', 32.5, ago(1), 'Transporte', true)
  push('Restaurante', 89.9, ago(2), 'Alimentação', true)
  push('Farmácia', 78.6, ago(2), 'Saúde', true)
  push('Energia elétrica', 186.5, due(2), 'Moradia', false, 'Energia elétrica')
  push('Cartão Nubank', 730, due(4), 'Compras', false, 'Fatura do cartão')
  push('Internet Vivo', 119.9, due(6), 'Moradia', false, 'Internet')
  push('Plano de saúde', 431.4, due(8), 'Saúde', false, 'Plano de saúde')
  push('Aluguel', 1493.6, ago(15), 'Moradia', true, 'Aluguel')
  push('Skin no jogo', 89.9, ago(4), 'Jogos', true)
  push('iFood', 49.9, ago(2), 'Alimentação', true)
  push('Atacadão', 674.4, ago(10), 'Alimentação', true)
  push('Posto de gasolina', 237.5, ago(8), 'Transporte', true)
  for (let i = 0; i < 12; i++)
    push('Financiamento da moto', 500, shift(ago(5), i - 3), 'Transporte', i <= 3, 'Financiamento', {
      index: i + 1,
      count: 12,
      group: 'sample-moto',
      bought: shift(ago(5), -4),
    })
  for (let i = 1; i <= 4; i++) {
    push('Internet Vivo', 119.9, shift(due(6), i), 'Moradia', false, 'Internet')
    push('Aluguel', 1493.6, shift(ago(15), i), 'Moradia', false, 'Aluguel')
    push('Aluguel', 1493.6, shift(ago(15), -i), 'Moradia', true, 'Aluguel')
    push('Mercado', 810 + i * 32, shift(ago(10), -i), 'Alimentação', true)
  }
  return {
    items,
    incomes: { '1900-01': 800000 },
    name: 'Demonstração',
    limits: { [month(now)]: { Alimentação: 145000, Jogos: 15000 } },
    goal: { name: 'Reserva de emergência', saved: 150000, target: 600000, end: month(shift(now, 8)) },
  }
}
