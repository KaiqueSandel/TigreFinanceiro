'use client'
import { useEffect, useRef, useState } from 'react'
import { Cloud, CloudOff, RefreshCw } from 'lucide-react'
import { connect, type Connection } from '@/lib/cloud'
import { reconcile, type Answer, type Request } from '@/lib/reconcile'
import type { Ledger } from '@/lib/money'
import type { Packet } from '@/lib/sync'

type Props = {
  local: Ledger | null
  rev: number
  blocked: boolean
  visible: boolean
  go: () => void
  save: (x: Ledger) => Promise<void>
}
type Session = { cloud: Connection; secret: string }
export function CloudPanel(props: Props) {
  const [session, setSession] = useState<Session | null>(null)
  const [status, statusSet] = useState('Somente neste aparelho')
  const [request, ask] = useState<Request | null>(null)
  const [entering, setEntering] = useState(false)
  const [running, setRunning] = useState(false)
  const trigger = useRef<(arg?: Answer) => void>(() => {})
  const latest = useRef(props)
  useEffect(() => {
    latest.current = props
    trigger.current()
  }, [props.rev, props.blocked])
  useEffect(() => {
    if (!session) return
    let live = true,
      busy = false,
      pending = false,
      failed = false
    let timerRetry: ReturnType<typeof setTimeout> | undefined
    let retryMs = 1200
    const { cloud, secret } = session
    const key = 'tigre.sync.v1/' + cloud.scope
    async function run(answer?: Answer) {
      if (!live) return
      if (busy) {
        pending = true
        return
      }
      const p = latest.current
      if (!navigator.onLine) {
        statusSet('Offline · salvo localmente')
        return
      }
      if (p.blocked) {
        statusSet('Aguardando fim da edição')
        return
      }
      clearTimeout(timerRetry)
      busy = true
      setRunning(true)
      statusSet('Sincronizando…')
      try {
        const raw =
          localStorage.getItem('tigre.sync.link') === key ? localStorage.getItem(key) : null
        const base: Packet | null = raw ? JSON.parse(raw) : null
        const result = await reconcile(
          cloud,
          secret,
          p.local,
          p.rev,
          base,
          () => live && !latest.current.blocked && latest.current.rev === p.rev,
          p.save,
          (packet) => {
            if (live && raw !== JSON.stringify(packet)) {
              localStorage.setItem(key, JSON.stringify(packet))
              localStorage.setItem('tigre.sync.link', key)
            }
          },
          answer,
        )
        if (!live) return
        if (result === 'retry') {
          pending = true
          return
        }
        retryMs = 1200
        ask(result === 'ok' ? null : result)
        statusSet(
          result === 'ok'
            ? failed
              ? 'Conectado · atualização periódica'
              : 'Sincronizado'
            : 'Aguardando confirmação',
        )
      } catch (e) {
        if (!live) return
        ask(null)
        const msg = (e as Error).message
        if (
          navigator.onLine &&
          ['unavailable', 'deadline-exceeded', 'aborted', 'network-request-failed'].includes(
            (e as { code: string }).code,
          )
        ) {
          statusSet('Reconectando · salvo localmente')
          timerRetry = setTimeout(() => run(), retryMs)
          retryMs = Math.min(30000, retryMs * 2)
          return
        }
        statusSet(
          !navigator.onLine
            ? 'Offline · salvo localmente'
            : msg.startsWith('Senha')
              ? 'Confira a frase de proteção'
              : msg.startsWith('Perfil grande') || msg.startsWith('Histórico')
                ? msg
                : 'Falha ao sincronizar · confira conexão, permissões e espaço',
        )
      } finally {
        busy = false
        if (live) {
          setRunning(false)
          if (pending) {
            pending = false
            setTimeout(() => run(), 160)
          }
        }
      }
    }
    trigger.current = run
    const retry = () => void run()
    const offline = () => {
      statusSet('Offline · salvo localmente')
      void cloud.network(false).catch(() => {})
    }
    const online = () => {
      statusSet('Reconectando · salvo localmente')
      void cloud.network(true).then(retry, retry)
    }
    const stop = cloud.listen(retry, () => {
      failed = true
      retry()
    })
    const timer = setInterval(() => {
      if (failed) retry()
    }, 45000)
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    window.addEventListener('focus', retry)
    retry()
    return () => {
      live = false
      trigger.current = () => {}
      clearInterval(timer)
      clearTimeout(timerRetry)
      stop()
      window.removeEventListener('online', online)
      window.removeEventListener('offline', offline)
      window.removeEventListener('focus', retry)
      void cloud.close().catch(() => {})
    }
  }, [session])
  async function login(form: HTMLFormElement) {
    const input = new FormData(form)
    const get = (key: string) => String(input.get(key) || '')
    const secret = get('secret')
    if (secret === get('password') || secret !== get('confirm')) {
      statusSet('Confirme a frase e use uma senha diferente da conta.')
      return
    }
    setEntering(true)
    statusSet('Entrando…')
    try {
      const cloud = await connect(
        get('project').trim(),
        get('api').trim(),
        get('email').trim(),
        get('password'),
      )
      form.reset()
      setSession({ cloud, secret })
    } catch {
      statusSet('Falha no acesso. Confira o projeto Firebase, conta e conexão.')
    } finally {
      setEntering(false)
    }
  }
  if (!props.visible)
    return session ? (
      <button className="syncTag" onClick={props.go}>
        <Cloud />
        {status}
      </button>
    ) : null
  return (
    <section className="card panel stack syncCard">
      <div className="row wrap">
        <h2 className="grow">Sincronização</h2>
        <span role="status" className="syncTag">
          {session ? <Cloud /> : <CloudOff />}
          {status}
        </span>
      </div>
      {session ? (
        <>
          <p>
            Projeto {session.cloud.scope.split('/')[0]} · A sessão termina ao fechar o app. Os dados
            locais permanecem.
          </p>
          {request && (
            <div className="stack box">
              <b>{request.question}</b>
              <div className="row wrap">
                {request.choices.map((choice) => (
                  <button
                    key={choice}
                    disabled={running || props.blocked}
                    className="soft"
                    onClick={() => {
                      if (
                        request.choices.length === 1 ||
                        window.confirm(
                          'Confirmar a escolha? As versões em conflito serão substituídas.',
                        )
                      )
                        trigger.current({ request, choice })
                    }}
                  >
                    {choice === 'local' ? 'Usar deste aparelho' : 'Usar da nuvem'}
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="row wrap">
            <button className="primary" disabled={running} onClick={() => trigger.current()}>
              <RefreshCw />
              Atualizar agora
            </button>
            <button
              className="soft"
              onClick={() => {
                setSession(null)
                ask(null)
                setRunning(false)
                statusSet('Somente neste aparelho')
              }}
            >
              Desconectar
            </button>
          </div>
        </>
      ) : (
        <details>
          <summary>Conectar PC e Android</summary>
          <form
            className="stack"
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault()
              void login(e.currentTarget)
            }}
          >
            <p>
              Faça um backup primeiro. Use o mesmo projeto Firebase e a mesma conta nos dois
              aparelhos. Os exemplos nunca são enviados.
            </p>
            <label>
              ID do projeto
              <input name="project" required placeholder="meu-projeto" autoCapitalize="none" />
            </label>
            <label>
              Chave de API Web do Firebase
              <input name="api" required autoCapitalize="none" type="password" />
            </label>
            <label>
              E-mail da conta Firebase Authentication
              <input name="email" type="email" required />
            </label>
            <label>
              Senha da conta
              <input name="password" type="password" required />
            </label>
            <label>
              Frase de proteção do perfil
              <input name="secret" type="password" minLength={12} required />
            </label>
            <label>
              Repita a frase
              <input name="confirm" type="password" minLength={12} required />
            </label>
            <small>
              Use uma frase exclusiva de pelo menos 12 caracteres. Guarde-a fora do app. Sem ela não
              é possível ler a cópia criptografada. Reconecte ao abrir o app para enviar alterações
              offline.
            </small>
            <button className="primary" disabled={entering}>
              Conectar e conferir perfil
            </button>
          </form>
        </details>
      )}
    </section>
  )
}
