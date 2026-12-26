import { getChatGPTUser } from '@/app/chatgpt-auth'
import { env } from 'cloudflare:workers'
import { z } from 'zod'
import { validDate, colors } from '@/lib/money'

export const dynamic = 'force-dynamic'
const positive = z.number().int().min(1).max(999999999999)
const date = z.string().refine(validDate)
const key = z.string().min(1).max(80)
const item = z.object({
  id: key,
  name: z.string().trim().min(1).max(96),
  type: key,
  day: date,
  category: key.refine((s) => Object.hasOwn(colors, s)),
  cents: positive,
  income: z.boolean(),
  paid: z.boolean(),
  bought: date.optional(),
  source: z.string().max(180).optional(),
  group: key.optional(),
  index: z.number().int().positive().max(600).optional(),
  count: z.number().int().positive().max(600).optional(),
})
const input = z.object({
  rev: z.number().int().min(0),
  data: z.object({
    name: z.string().trim().min(1).max(48),
    incomes: z
      .record(z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), positive)
      .refine((v) => Object.keys(v).length > 0),
    items: z
      .array(item)
      .max(8000)
      .refine((v) => new Set(v.map((x) => x.id)).size === v.length),
  }),
})
const respond = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie' } })
export async function GET() {
  const user = await getChatGPTUser()
  if (!user) return respond({ signedIn: false })
  const row = await env.DB.prepare('SELECT ledger,revision FROM accounts WHERE owner = ?')
    .bind(user.userId)
    .first<{ ledger: string; revision: number }>()
  return respond({ signedIn: true, rev: row?.revision || 0, data: row ? JSON.parse(row.ledger) : null })
}
export async function POST(request: Request) {
  const user = await getChatGPTUser()
  if (!user) return respond({}, 401)
  const origin = request.headers.get('origin')
  if (
    !origin ||
    new URL(request.url).host !== new URL(origin).host ||
    request.headers.get('content-type') !== 'application/json' ||
    request.headers.get('x-tigre') !== '1'
  )
    return respond({}, 403)
  const payload = await request.text()
  if (new TextEncoder().encode(payload).length > 1750000) return respond({}, 413)
  const result = input.safeParse(
    await Promise.resolve()
      .then(() => JSON.parse(payload))
      .catch(() => null),
  )
  if (!result.success) return respond({}, 400)
  const { rev, data } = result.data
  const write =
    rev === 0
      ? env.DB.prepare(
          'INSERT INTO accounts (owner,revision,ledger) VALUES (?,1,?) ON CONFLICT(owner) DO NOTHING',
        ).bind(user.userId, JSON.stringify(data))
      : env.DB.prepare(
          'UPDATE accounts SET ledger=?,revision=revision+1 WHERE owner=? AND revision=?',
        ).bind(JSON.stringify(data), user.userId, rev)
  const saved = await write.run()
  return saved.meta.changes === 1 ? respond({ rev: rev + 1 }) : respond({}, 409)
}
