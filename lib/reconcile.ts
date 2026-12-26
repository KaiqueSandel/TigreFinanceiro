import type { Ledger } from './money'
import { equal, seal, openPacket, plan, type Packet, type Decision } from './sync'
import type { Connection } from './cloud'
export type Request = { rev: number; packet: Packet | null; question: string; choices: Decision[] }
export type Answer = { request: Request; choice: Decision }
export async function reconcile(
  cloud: Pick<Connection, 'scope' | 'read' | 'write'>,
  secret: string,
  local: Ledger | null,
  rev: number,
  previous: Packet | null,
  active: () => boolean,
  save: (data: Ledger) => Promise<void>,
  remember: (p: Packet) => void,
  answer?: Answer,
) {
  const packet = await cloud.read()
  if (
    previous &&
    (!packet ||
      packet.rev < previous.rev ||
      (packet.rev === previous.rev && !equal(packet, previous)))
  )
    throw Error('Histórico remoto inesperado. Sincronização suspensa.')
  const remote = packet ? await openPacket(cloud.scope, secret, packet) : null
  const base = previous
    ? equal(previous, packet)
      ? remote
      : await openPacket(cloud.scope, secret, previous)
    : null
  const choice =
    answer?.request.rev === rev && equal(answer.request.packet, packet) ? answer.choice : undefined
  const { data, question, choices } = plan(base, local, remote, choice)
  if (!active()) return 'retry'
  if (!data || (question && (!choice || !choices.some((value) => value === choice))))
    return { rev, packet, question, choices }
  let head = packet
  if (!equal(remote, data)) {
    head = await seal(cloud.scope, secret, (packet?.rev ?? 0) + 1, data)
    if (!active() || !(await cloud.write(packet, head))) return 'retry'
  }
  if (!active()) return 'retry'
  if (!equal(data, local)) await save(data)
  if (head) remember(head)
  return 'ok'
}
