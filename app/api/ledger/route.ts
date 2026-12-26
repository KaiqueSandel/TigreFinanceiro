import { getChatGPTUser } from '@/app/chatgpt-auth'
import { env } from 'cloudflare:workers'
export const dynamic = 'force-dynamic'
// Somente para migração explícita de um orçamento da edição 1.
export async function GET(request: Request) {
  const user = await getChatGPTUser()
  const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' }
  if (!user || request.headers.get('X-Tigre-Migrate') !== '1')
    return Response.json({}, { status: 403, headers })
  const row = await env.DB.prepare('SELECT ledger FROM accounts WHERE owner = ?')
    .bind(user.userId)
    .first<{ ledger: string }>()
  return Response.json({ data: row ? JSON.parse(row.ledger) : null }, { headers })
}
