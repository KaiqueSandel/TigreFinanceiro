import { month, shift, totals, sum, normalize, schedule, type Ledger, type Item } from './money'
export function groupBy(items: Item[], key: (x: Item) => string) {
  const map = new Map<string, { name: string; n: number; amount: number }>()
  for (const x of items) {
    const name = key(x),
      canonical = normalize(name).replace(/\s+/g, ' ')
    const row = map.get(canonical) || { name, n: 0, amount: 0 }
    row.n++
    row.amount += x.cents
    map.set(canonical, row)
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'pt-BR'))
}
const rules = [
  {
    name: 'Jogos e itens virtuais',
    re: /\b(skins?(?! care\b)|robux|steam|valorant|fortnite|free fire|riot points|v[- ]?bucks|passe de batalha|loot ?box(es)?|jogos? online|itens? virtuais?|coins? no jogo|gacha|moedas? virtuais?)\b/,
    tip: 'Confira se as compras dentro dos jogos cabem no limite de lazer. Considere definir um teto mensal.',
  },
  {
    name: 'Juros, multas e crédito caro',
    re: /\b(juros|rotativo|multa|mora|cheque especial|agiota)\b/,
    tip: 'Verifique os encargos e as datas. Separe o valor das próximas contas antes do vencimento.',
  },
  {
    name: 'Apostas',
    re: /\b(apostas?|bets?|bet365|betano|cassino|tigrinho|poker|sportingbet)\b/,
    tip: 'Confira a frequência e o impacto das apostas no dinheiro reservado às contas essenciais.',
  },
  {
    name: 'Delivery',
    re: /\b(ifood|i food|delivery|rappi|uber eats|99food)\b/,
    tip: 'Compare o custo dos pedidos com o de refeições preparadas em casa, incluindo as taxas.',
  },
  {
    name: 'Assinaturas',
    re: /\b(assinaturas?|streaming|netflix|spotify|disney\+?|youtube premium|prime video|hbo|game pass)\b/,
    tip: 'Confira cobranças repetidas e assinaturas que você já não utiliza.',
  },
]
export function analyze(db: Ledger, m: string, now: string) {
  const t = totals(db, m),
    prev = totals(db, month(shift(m, -1)))
  const trend = Array.from({ length: 6 }, (_, i) => {
    const key = month(shift(m, i - 5))
    return { key, ...totals(db, key) }
  })
  const cats = groupBy(t.expenses, (x) => x.category)
  const stores = groupBy(t.expenses, (x) => x.name)
  const limits = Object.entries(db.limits?.[m] || {})
    .map(([name, cap]) => {
      const used = cats.find((c) => c.name === name)?.amount || 0
      return { name, cap, used, ratio: (100 * used) / cap }
    })
    .sort((a, b) => b.ratio - a.ratio)
  const checks = [
    ...rules.map((r) => ({ ...r, items: [] as Item[] })),
    {
      name: 'Sua lista de atenção',
      tip: 'Esses lançamentos incluem palavras que você escolheu acompanhar.',
      items: [] as Item[],
      re: /$^/,
    },
  ]
  const custom = db.watch?.map(normalize).filter(Boolean) || []
  for (const i of t.expenses) {
    const name = normalize(i.name + ' ' + i.type)
    let idx = rules.findIndex((r) => r.re.test(name))
    if (idx < 0 && i.category === 'Jogos') idx = 0
    if (idx < 0 && custom.some((w) => name.includes(w))) idx = rules.length
    if (idx >= 0) checks[idx].items.push(i)
  }
  const warnings = checks
    .filter((c) => c.items.length)
    .map((c) => ({ ...c, amount: sum(c.items) }))
    .sort((a, b) => b.amount - a.amount)
  const flagged = warnings.reduce((n, r) => n + r.amount, 0)
  const late = t.expenses.filter((x) => !x.paid && x.day < now)
  const next = totals(db, month(shift(m, 1)))
  const comparison = prev.expenses.length ? (100 * (t.spent - prev.spent)) / prev.spent : null
  const pct = (n: number) => (t.spent ? Math.round((n / t.spent) * 1000) / 10 : 0)
  return { t, prev, cats, stores, limits, trend, warnings, flagged, late, next, comparison, pct }
}
export function forecast(db: Ledger, first: string, count: number, total: number) {
  return schedule(first, count, total, false).map((p) => {
    const t = totals(db, month(p.day))
    return {
      ...p,
      free: t.free - p.cents,
      headroom: t.limit - t.spent - p.cents,
      percent: (100 * (t.spent + p.cents)) / t.income,
    }
  })
}
export function contribution(goal: NonNullable<Ledger['goal']>, now: string) {
  const months = Math.max(
    1,
    (Number(goal.end.slice(0, 4)) - Number(now.slice(0, 4))) * 12 +
      Number(goal.end.slice(5, 7)) -
      Number(now.slice(5, 7)) +
      1,
  )
  return Math.ceil(Math.max(0, goal.target - goal.saved) / months)
}
export const percent = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%'
