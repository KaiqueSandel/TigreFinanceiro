import type { Ledger } from './money'
import { validate, backup, restore } from './local'

export type Packet = { rev: number; box: string }
export type Decision = 'local' | 'remote'
export function equal(a: unknown, b: unknown) {
  return JSON.stringify(a, canonical) === JSON.stringify(b, canonical)
}
function canonical(_: string, v: unknown) {
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const obj = v as Record<string, unknown>
    return Object.fromEntries(
      Object.keys(obj)
        .sort()
        .map((k) => [k, obj[k]]),
    )
  }
  return v
}
// Keep independent changes. A deletion competes with an edit just like two edits.
export function merge(base: Ledger, local: Ledger, remote: Ledger, prefer?: Decision) {
  let conflicts = 0
  function pick<T>(a: T, l: T, r: T) {
    if (equal(l, r) || equal(a, r)) return l
    if (equal(a, l)) return r
    conflicts++
    return prefer === 'remote' ? r : l
  }
  function records<T>(
    a: Record<string, T> = {},
    l: Record<string, T> = {},
    r: Record<string, T> = {},
  ) {
    const result: Record<string, T> = Object.create(null)
    for (const k of new Set([...Object.keys(a), ...Object.keys(l), ...Object.keys(r)])) {
      const v = pick(a[k], l[k], r[k])
      if (v !== undefined) result[k] = v
    }
    return result
  }
  const limits: NonNullable<Ledger['limits']> = {}
  for (const m of Object.keys({ ...base.limits, ...local.limits, ...remote.limits })) {
    const values = records(base.limits?.[m], local.limits?.[m], remote.limits?.[m])
    if (Object.keys(values).length) limits[m] = values
  }
  const index = (x: Ledger) => Object.fromEntries(x.items.map((i) => [i.id, i]))
  const items = Object.values(records(index(base), index(local), index(remote)))
  const data = {
    items,
    name: pick(base.name, local.name, remote.name),
    incomes: records(base.incomes, local.incomes, remote.incomes),
    limits: Object.keys(limits).length ? limits : undefined,
    watch: pick(base.watch, local.watch, remote.watch),
    goal: pick(base.goal, local.goal, remote.goal),
  }
  return { data: validate(JSON.parse(JSON.stringify(data))), conflicts }
}
export async function seal(
  scope: string,
  secret: string,
  rev: number,
  data: Ledger,
): Promise<Packet> {
  if (secret.length < 12) throw Error('Frase muito curta.')
  const box = await backup(data, JSON.stringify(['tigre-sync-v1', scope, rev, secret]))
  if (box.length > 950000)
    throw Error('Perfil grande demais para a sincronização. Use backup local.')
  return { rev, box }
}
export async function openPacket(scope: string, secret: string, p: Packet) {
  if (
    !Number.isSafeInteger(p.rev) ||
    p.rev < 1 ||
    typeof p.box !== 'string' ||
    p.box.length > 950000
  )
    throw Error('Versão remota inválida.')
  return restore(p.box, JSON.stringify(['tigre-sync-v1', scope, p.rev, secret]))
}
export function plan(
  base: Ledger | null,
  local: Ledger | null,
  remote: Ledger | null,
  prefer?: Decision,
) {
  if (!remote)
    return {
      data: local,
      question: local
        ? 'Enviar o perfil deste aparelho pela primeira vez? Faça um backup antes.'
        : 'Crie primeiro um perfil no PC.',
      choices: local ? ['local' as const] : [],
    }
  if (!local)
    return {
      data: remote,
      question: 'Trazer o perfil da nuvem para este aparelho?',
      choices: ['remote' as const],
    }
  if (equal(local, remote)) return { data: local, question: '', choices: [] }
  const choices: Decision[] = ['local', 'remote']
  if (!base)
    return {
      data: prefer === 'remote' ? remote : local,
      question:
        'Perfis diferentes sem histórico comum. A escolha substitui todo o outro perfil. Faça backup dos dois antes.',
      choices,
    }
  if (equal(local, base)) return { data: remote, question: '', choices: [] }
  if (equal(remote, base)) return { data: local, question: '', choices: [] }
  const { data, conflicts } = merge(base, local, remote, prefer)
  return {
    data,
    question: conflicts
      ? conflicts +
        ' conflito(s). Escolha qual lado manter nas divergências. As demais mudanças serão combinadas.'
      : '',
    choices,
  }
}
