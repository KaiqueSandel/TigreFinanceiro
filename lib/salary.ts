import { cents, validDate, type Ledger } from './money'

// All amounts are integer centavos. The automatic mode covers one ordinary
// monthly CLT paycheck. See docs/guia.md for sources, limits and examples.
const brackets = [
  [162100, 75],
  [290284, 90],
  [435427, 120],
  [847555, 140],
] as const
const progressive = [
  [242880, 0, 0],
  [282665, 75, 18216],
  [375105, 150, 39416],
  [466468, 225, 67549],
  [Infinity, 275, 90873],
] as const

export function payroll2026(gross: number, dependents: number) {
  if (
    !Number.isSafeInteger(gross) ||
    gross < 1 ||
    gross > 999999999999 ||
    !Number.isInteger(dependents) ||
    dependents < 0 ||
    dependents > 99
  )
    throw new RangeError('Dados de cálculo inválidos.')
  let inss = 0,
    previous = 0
  for (const [cap, rate] of brackets) {
    // eSocial truncates each band before summing.
    inss += Math.floor(((Math.min(gross, cap) - previous) * rate) / 1000)
    if (gross <= cap) break
    previous = cap
  }
  const legal = inss + 18959 * dependents
  const simplified = legal < 60720
  const taxable = Math.max(0, gross - Math.max(60720, legal))
  const [, rate, offset] = progressive.find(([cap]) => taxable <= cap)!
  const tax = Math.max(0, Math.round((taxable * rate) / 1000) - offset)
  const reduction =
    gross <= 500000
      ? tax
      : gross >= 735000
        ? 0
        : Math.max(0, Math.min(tax, Math.round((97862 * 1000000 - 133145 * gross) / 1000000)))
  const due = tax - reduction
  return {
    inss,
    irrf: due <= 1000 ? 0 : due,
    taxable,
    simplified,
    reduction,
    waived: due > 0 && due <= 1000,
  }
}

export const emptySalary = {
  gross: '',
  dependents: '',
  inss: '',
  irrf: '',
  transport: '',
  vtCost: '',
  other: '',
  basic: '',
  useVT: false,
  manual: false,
}
export type SalaryDraft = typeof emptySalary

export function calculateSalary(draft: SalaryDraft, period: string) {
  const { gross, manual, dependents, useVT } = draft
  // The general parser returns 0 for malformed input. Don't mistake that for
  // a legitimate zero on a deduction, especially in payslip mode.
  const parse = (s: string, required = false) => {
    if (!s.trim() && !required) return 0
    if (/^(?:R\$\s*)?0+(?:[.,]0{1,2})?$/i.test(s.trim())) return 0
    return cents(s) || NaN
  }
  if (!validDate(period + '-01')) return { error: 'Escolha um mês válido no perfil.' }
  const amount = parse(gross)
  if (!amount) return { error: 'Informe um salário bruto maior que zero.' }
  if (!manual && !period.startsWith('2026-'))
    return { error: 'Para este ano, use os descontos do holerite.' }
  if (!manual && !/^\d{0,2}$/.test(dependents))
    return { error: 'Confira a quantidade de dependentes.' }
  const estimate = manual ? null : payroll2026(amount, +dependents)
  const inss = estimate?.inss ?? parse(draft.inss, true)
  const irrf = estimate?.irrf ?? parse(draft.irrf, true)
  const other = parse(draft.other)
  if (!Number.isFinite(inss + irrf))
    return { error: 'Preencha INSS e IRRF. Use zero se não houver desconto.' }
  if (!Number.isFinite(other)) return { error: 'Confira o valor dos outros descontos.' }
  let transport = 0
  if (manual) transport = parse(draft.transport)
  else if (useVT) {
    const salary = draft.basic.trim() ? parse(draft.basic) : amount
    if (!salary || salary > amount)
      return { error: 'O salário básico deve ser positivo e não pode superar o bruto.' }
    transport = Math.min(parse(draft.vtCost, true), Math.round((salary * 6) / 100))
  }
  if (!Number.isFinite(transport)) return { error: 'Confira o valor do vale-transporte.' }
  const total = inss + irrf + transport + other
  const net = amount - total
  if (net <= 0) return { error: 'Os descontos precisam ser menores que o salário bruto.' }
  return { result: { amount, inss, irrf, transport, other, total, net, estimate } }
}

export function applyIncome(
  data: Ledger | null,
  name: string,
  period: string,
  amount: number,
): Ledger {
  if (
    !name.trim() ||
    !validDate(period + '-01') ||
    !Number.isSafeInteger(amount) ||
    amount < 1 ||
    amount > 999999999999
  )
    throw new RangeError('Confira o nome, o mês e o valor da renda.')
  const incomes = { ...data?.incomes }
  // baseIncome uses the earliest amount even for months before the first
  // configured period. Keep that fallback when editing the earliest period.
  const earliest = Object.keys(incomes).sort()[0]
  if (data && period <= earliest && period > '1900-01' && incomes[earliest] !== amount)
    incomes['1900-01'] = incomes[earliest]
  incomes[period] = amount
  return { ...(data ?? { items: [] }), name: name.trim(), incomes }
}
