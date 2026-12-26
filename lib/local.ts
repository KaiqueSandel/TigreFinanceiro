import { z } from 'zod'
import { validDate, colors, type Ledger } from './money'
const positive = z.number().int().min(1).max(999999999999)
const date = z.string().refine(validDate)
const period = z.string().refine((s) => validDate(s + '-01'))
const key = z.string().min(1).max(80)
const category = key.refine((s) => Object.hasOwn(colors, s))
const item = z
  .object({
    id: key,
    name: z.string().trim().min(1).max(96),
    type: key,
    day: date,
    category,
    cents: positive,
    income: z.boolean(),
    paid: z.boolean(),
    scheduled: z.boolean().optional(),
    bought: date.optional(),
    source: z.string().max(180).optional(),
    group: key.optional(),
    index: z.number().int().positive().max(600).optional(),
    count: z.number().int().positive().max(600).optional(),
  })
  .refine((x) => !x.scheduled || (!x.paid && !x.group && !x.count && !x.index))
  .refine((x) => !x.group || (!!x.bought && !!x.count && !!x.index && x.index <= x.count))
const schema = z
  .object({
    name: z.string().trim().min(1).max(48),
    incomes: z.record(period, positive).refine((v) => Object.keys(v).length > 0),
    items: z
      .array(item)
      .max(80000)
      .refine(
        (xs) =>
          new Set(xs.map((x) => x.id)).size === xs.length &&
          Number.isSafeInteger(xs.reduce((n, x) => n + x.cents, 0)),
      ),
    limits: z.record(period, z.record(category, positive)).optional(),
    goal: z
      .object({
        name: key,
        target: positive,
        saved: z.number().int().min(0).max(999999999999),
        end: period,
      })
      .optional(),
    watch: z.array(z.string().trim().min(2).max(50)).max(30).optional(),
  })
  .strict()
export function validate(raw: unknown): Ledger {
  const result = schema.safeParse(raw)
  if (!result.success)
    throw Error(
      'Verifique o arquivo, os valores, as datas e os lançamentos duplicados. Os dados atuais foram preservados.',
    )
  return result.data
}
type Snapshot = { data: Ledger; rev: number; at: string }
type Bridge = {
  postMessage: (m: string) => void
  addEventListener: (kind: string, fn: (e: { data: string }) => void) => void
  removeEventListener: (kind: string, fn: (e: { data: string }) => void) => void
}
const bridge: Bridge | undefined =
  typeof window !== 'undefined' && location.origin === 'https://tigre.invalid'
    ? (window as unknown as { chrome?: { webview: Bridge } }).chrome?.webview
    : undefined
declare global {
  interface Window {
    saveAndroid?: (name: string, content: string, type: string) => Promise<void>
  }
}
export const android = typeof window !== 'undefined' && !!window.saveAndroid
export async function exportAndroid(file: Blob, name: string) {
  await window.saveAndroid!(
    name,
    b64(new Uint8Array(await file.arrayBuffer())),
    file.type.split(';')[0] || 'application/octet-stream',
  )
}
export const desktop = !!bridge
export function native(cmd: string): Promise<string> {
  if (!bridge) return Promise.reject(Error('A janela do aplicativo está indisponível.'))
  const host = bridge
  return new Promise((ok, no) => {
    const id = crypto.randomUUID() + '|'
    function end() {
      clearTimeout(timer)
      host.removeEventListener('message', handle)
    }
    const timer = setTimeout(
      () => {
        end()
        no(Error('O Windows não confirmou a operação. Reabra o Tigre para conferir os dados.'))
      },
      cmd.startsWith('export ') ? 900000 : 25000,
    )
    function handle(e: { data: string }) {
      if (!e.data.startsWith(id)) return
      end()
      const reply = e.data.slice(id.length)
      if (reply.startsWith('!')) no(Error(reply.slice(1)))
      else ok(reply)
    }
    host.addEventListener('message', handle)
    host.postMessage(id + cmd)
  })
}
function store(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open('TigreFinanceiro_v2', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('perfil')
    r.onerror = () =>
      no(
        Error(
          'Armazenamento local indisponível. Verifique o modo privado e as permissões do navegador.',
        ),
      )
    r.onsuccess = () => ok(r.result)
  })
}
async function loadBrowser(previous: boolean) {
  const db = await store()
  try {
    return await new Promise<Snapshot | undefined>((ok, no) => {
      const req = db
        .transaction('perfil')
        .objectStore('perfil')
        .get(previous ? 'anterior' : 'atual')
      req.onsuccess = () => ok(req.result)
      req.onerror = () => no(Error('Falha ao ler os dados locais.'))
    })
  } finally {
    db.close()
  }
}
export async function readLocal(previous = false): Promise<Snapshot | null> {
  const raw = desktop
    ? JSON.parse(await native(previous ? 'previous' : 'read'))
    : await loadBrowser(previous)
  if (raw == null) return null
  if (!Number.isSafeInteger(raw.rev) || raw.rev < 1) throw Error('Versão de dados inválida.')
  return { data: validate(raw.data), rev: raw.rev, at: raw.at }
}
export async function writeLocal(data: Ledger, rev: number) {
  const next: Snapshot = { rev: rev + 1, at: new Date().toISOString(), data: validate(data) }
  const payload = JSON.stringify(next)
  if (payload.length > 24000000)
    throw Error('Limite local alcançado. Exporte uma cópia de segurança antes de continuar.')
  if (desktop) {
    if ((await native('save ' + rev + ' ' + payload)) !== 'ok')
      throw Error('O Windows não confirmou a gravação.')
  } else {
    const db = await store()
    try {
      await new Promise<void>((ok, no) => {
        const tx = db.transaction('perfil', 'readwrite')
        const st = tx.objectStore('perfil')
        const get = st.get('atual')
        let conflict = false
        tx.oncomplete = () => ok()
        tx.onabort = () =>
          no(
            Error(
              conflict
                ? 'Outra janela alterou seu orçamento. Atualize a página para conferir.'
                : 'Falha ao gravar neste navegador. Confira as permissões e o espaço disponível.',
            ),
          )
        get.onsuccess = () => {
          const old = get.result
          if ((old?.rev || 0) !== rev) {
            conflict = true
            tx.abort()
            return
          }
          if (old) st.put(old, 'anterior')
          st.put(next, 'atual')
        }
      })
    } finally {
      db.close()
    }
    if (!rev && typeof navigator !== 'undefined') navigator.storage?.persist?.().catch(() => {})
  }
  return next.rev
}
const enc = new TextEncoder()
const b64 = (data: Uint8Array) => {
  let s = ''
  for (let i = 0; i < data.length; i += 8192)
    s += String.fromCharCode(...data.subarray(i, i + 8192))
  return btoa(s)
}
const un64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
async function backupKey(pass: string, salt: Uint8Array<ArrayBuffer>) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, [
    'deriveKey',
  ])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}
export async function backup(data: Ledger, pass: string) {
  if (pass.length < 10) throw Error('Escolha uma senha com pelo menos 10 caracteres.')
  const iv = crypto.getRandomValues(new Uint8Array(12)),
    salt = crypto.getRandomValues(new Uint8Array(16))
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await backupKey(pass, salt),
    enc.encode(JSON.stringify(validate(data))),
  )
  return JSON.stringify({
    format: 'Tigre-2',
    iv: b64(iv),
    salt: b64(salt),
    ciphertext: b64(new Uint8Array(encrypted)),
  })
}
export async function restore(text: string, pass: string) {
  try {
    const v = JSON.parse(text)
    if (v.format !== 'Tigre-2') throw Error()
    const raw = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: un64(v.iv) },
      await backupKey(pass, un64(v.salt)),
      un64(v.ciphertext),
    )
    return validate(JSON.parse(new TextDecoder().decode(raw)))
  } catch {
    throw Error('Senha incorreta ou arquivo de backup inválido. Nenhum dado foi alterado.')
  }
}

export async function exportWindows(file: Blob, name: string) {
  const result = await native(
    'export ' + name + '|' + b64(new Uint8Array(await file.arrayBuffer())),
  )
  if (result !== 'ok') throw Error('O Windows não confirmou a exportação.')
}
