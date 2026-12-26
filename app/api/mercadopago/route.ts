import { env } from 'cloudflare:workers'
import { getChatGPTUser } from '@/app/chatgpt-auth'
import { importCSV } from '@/lib/csv'

export const dynamic = 'force-dynamic'
const root = 'https://api.mercadopago.com/v1/account/settlement_report/'
const reply = (v: unknown, status = 200) =>
  Response.json(v, { status, headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie' } })
type Report = { id: number | string; file_name?: string; begin_date: string; end_date: string }
export async function GET(req: Request) {
  const who = await getChatGPTUser()
  if (!who) return reply({}, 401)
  const ready = !!env.MP_ACCESS_TOKEN && env.MP_TIGRE_USER_ID === who.userId
  const id = new URL(req.url).searchParams.get('id')
  if (!ready) return reply({ ready: false, account: who.userId })
  const options: RequestInit = {
    headers: { Authorization: 'Bearer ' + env.MP_ACCESS_TOKEN },
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  }
  try {
    const result = await fetch(root + 'list', options)
    if (!result.ok)
      return reply(
        { message: 'Não foi possível listar relatórios. Confira a autorização e o acesso da conta.' },
        502,
      )
    const reports = (await result.json()) as Report[]
    if (!Array.isArray(reports)) return reply({ message: 'Formato de relatório inesperado.' }, 502)
    const available = reports
      .filter(
        (r) => r.file_name && /^[a-z0-9_.-]+\.csv$/i.test(r.file_name) && r.begin_date && r.end_date,
      )
      .sort((a, b) => b.end_date.localeCompare(a.end_date))
    if (!id)
      return reply({
        ready: true,
        account: who.userId,
        reports: available.map((r) => ({
          id: String(r.id),
          start: r.begin_date.slice(0, 10),
          end: r.end_date.slice(0, 10),
        })),
      })
    const match = available.find((r) => String(r.id) === id)
    if (!match) return reply({ message: 'Relatório indisponível. Atualize a lista.' }, 404)
    const file = await fetch(root + encodeURIComponent(match.file_name!), options)
    if (!file.ok || !file.body) return reply({ message: 'Relatório ainda indisponível.' }, 502)
    const stream = file.body.getReader(),
      decoder = new TextDecoder()
    let bytes = 0,
      content = ''
    for (;;) {
      const { done, value } = await stream.read()
      if (done) break
      bytes += value.length
      if (bytes > 3000000) {
        await stream.cancel()
        return reply({ message: 'Use um período menor, com arquivo de até 3 MB.' }, 413)
      }
      content += decoder.decode(value, { stream: true })
    }
    const parsed = importCSV(content + decoder.decode(), [])
    return reply(parsed)
  } catch {
    return reply(
      { message: 'Falha na consulta. Confira as colunas do CSV e a disponibilidade da API.' },
      502,
    )
  }
}
