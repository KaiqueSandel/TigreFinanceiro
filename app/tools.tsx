'use client'
import { android, exportAndroid, desktop, exportWindows } from '@/lib/local'
import { useState, useEffect, useEffectEvent } from 'react'
import {
  Bell,
  CalendarPlus,
  Copy,
  ExternalLink,
  PiggyBank,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { cash, today, days, label } from '@/lib/money'
import { Dialog, type Summary, type Money, Warning } from './ui'
export async function download(content: BlobPart, name: string, type: string) {
  const file = new Blob([content], { type })
  if (android) return exportAndroid(file, name)
  if (desktop) return exportWindows(file, name)
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
export function Reminder({
  close,
  active,
  save,
}: {
  close: () => void
  active: string
  save: (v: string) => void
}) {
  const [time, setTime] = useState(active || '20:00')
  const [error, setError] = useState('')
  async function calendar() {
    const d = new Date()
    const when = (d.toTimeString().slice(0, 5) >= time ? days(today(), 1) : today()).replaceAll(
      '-',
      '',
    )
    const stamp = d.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Tigre Financeiro//BR',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:' + crypto.randomUUID() + '@tigre-financeiro',
      'DTSTAMP:' + stamp,
      'DTSTART:' + when + 'T' + time.replace(':', '') + '00',
      'DURATION:PT5M',
      'RRULE:FREQ=DAILY',
      'SUMMARY:Fez alguma compra hoje?',
      'DESCRIPTION:Registre no Tigre Financeiro',
      ...(desktop || android ? [] : ['URL:' + location.origin + '/?registrar=1']),
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'TRIGGER:PT0M',
      'DESCRIPTION:Fez alguma compra hoje?',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ]
    try {
      await download(lines.join('\r\n'), 'Lembrete-Tigre.ics', 'text/calendar;charset=utf-8')
    } catch (e) {
      setError((e as Error).message)
      return
    }
    setError(
      'Abra o arquivo na sua agenda e confirme a importação uma única vez. Edite ou remova o evento diretamente na agenda.',
    )
  }
  return (
    <Dialog title="Lembrete diário" close={close}>
      <div className="stack">
        <div className="note">
          <b>Fez alguma compra hoje?</b>
          <p>
            O Tigre fará essa pergunta uma vez por dia quando o app estiver aberto a partir do
            horário escolhido.
          </p>
        </div>
        <label>
          Horário local
          <input type="time" value={time} required onChange={(e) => setTime(e.target.value)} />
        </label>
        <button
          className="primary"
          disabled={!time}
          onClick={async () => {
            if (
              !desktop &&
              !android &&
              'Notification' in window &&
              Notification.permission === 'default'
            ) {
              try {
                await Notification.requestPermission()
              } catch {}
            }
            save(time)
          }}
        >
          <Bell />
          {active ? 'Salvar horário' : 'Ativar lembrete'}
        </button>
        {active && (
          <button className="textbtn" onClick={() => save('')}>
            Desativar neste aparelho
          </button>
        )}
        <p>
          No navegador, você pode permitir notificações do sistema. Para receber o lembrete com o
          app fechado, importe o evento com alarme no seu calendário.
        </p>
        <button className="soft" disabled={!time} onClick={calendar}>
          <CalendarPlus />
          Baixar evento diário
        </button>
        {error && <small role="status">{error}</small>}
      </div>
    </Dialog>
  )
}
export function useDaily(time: string, onDay: (day: string) => void, notify: () => void) {
  const tick = useEffectEvent(() => {
    const date = new Date()
    const day = today(date)
    onDay(day)
    if (
      !time ||
      date.toTimeString().slice(0, 5) < time ||
      localStorage.getItem('tigre.reminded') === day
    )
      return
    localStorage.setItem('tigre.reminded', day)
    notify()
    if ('Notification' in window && Notification.permission === 'granted') {
      const options = {
        body: 'Fez alguma compra hoje? Registre no Tigre.',
        icon: '/tigre192.png',
        tag: 'tigre-daily',
      }
      if ('serviceWorker' in navigator)
        navigator.serviceWorker
          .getRegistration()
          .then((r) =>
            r
              ? r.showNotification('Tigre Financeiro', options)
              : void new Notification('Tigre Financeiro', options),
          )
          .catch(() => {})
      else
        try {
          new Notification('Tigre Financeiro', options)
        } catch {}
    }
  })
  useEffect(() => {
    function check() {
      tick()
    }
    check()
    const timer = setInterval(check, 25000)
    let rollover: ReturnType<typeof setTimeout>
    function atMidnight() {
      const midnight = new Date()
      midnight.setHours(24, 0, 0, 0)
      rollover = setTimeout(
        () => {
          check()
          atMidnight()
        },
        Math.max(1, midnight.getTime() - Date.now() + 50),
      )
    }
    atMidnight()
    window.addEventListener('focus', check)
    window.addEventListener('pageshow', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      clearTimeout(rollover)
      window.removeEventListener('focus', check)
      window.removeEventListener('pageshow', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [time])
}
export function Learn({ t, m, fmt }: { t: Summary; m: string; fmt: Money }) {
  const [open, toggle] = useState(false)
  const [copy, setCopy] = useState('')
  const [include, setInclude] = useState(false)
  const [goal, setGoal] = useState('Montar uma reserva de emergência')
  const prompt =
    'Quero aprender sobre finanças pessoais no Brasil. Meu objetivo é ' +
    goal.toLowerCase() +
    '. Tenho ' +
    Math.floor(t.used) +
    '% da renda comprometida em ' +
    label(m) +
    '. ' +
    (include
      ? 'Minha renda é ' +
        cash(t.income) +
        ', minhas despesas são ' +
        cash(t.spent) +
        ' e meu saldo previsto é ' +
        cash(t.free) +
        '. '
      : '') +
    'Dê três passos educativos simples, priorizando despesas essenciais, eventual dívida cara e reserva de emergência. Explique risco, liquidez, custos e impostos, sem recomendar ativos específicos ou prometer retornos. Antes de estimar aportes, pergunte sobre dívidas, prazos e tolerância ao risco. Cite fontes oficiais brasileiras.'
  return (
    <div className="stack gap">
      <Warning t={t} fmt={fmt} />
      <section className="card panel stack">
        <h2 className="row">
          <PiggyBank className="purple" />
          Seu planejamento para {label(m).toLowerCase()}
        </h2>
        <p>
          Depois das despesas lançadas, seu saldo previsto é de <b>{fmt(t.free)}</b>.{' '}
          {t.used >= 80
            ? 'Confira os vencimentos e o custo das dívidas antes de separar dinheiro para investir.'
            : 'Antes de investir, confira se há despesas que ainda não entraram no orçamento.'}
        </p>
        <div className="box">
          <h3 className="row">
            <ShieldCheck />
            Reserva de emergência
          </h3>
          <p>
            Para imprevistos, pesquise opções de baixo risco com resgate rápido. Verifique o prazo
            de liquidação e se há carência.
          </p>
          <a
            className="textbtn"
            href="https://www.gov.br/investidor/pt-br/investir/antes-de-investir/defina-seus-objetivos/emergencias-e-aposentadoria"
            target="_blank"
            rel="noreferrer"
          >
            Aprender no Portal do Investidor <ExternalLink />
          </a>
        </div>
        <label>
          O que você quer aprender?
          <select value={goal} onChange={(e) => setGoal(e.target.value)}>
            {[
              'Montar uma reserva de emergência',
              'Organizar e quitar dívidas',
              'Entender a renda fixa',
              'Planejar uma compra',
              'Começar a investir',
            ].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <button
          className="primary fit"
          onClick={() => {
            toggle(true)
            setCopy('')
          }}
        >
          <Sparkles />
          Pedir dicas ao ChatGPT
        </button>
        <small>Conteúdo educativo. Os valores do orçamento são estimativas.</small>
      </section>
      {open && (
        <Dialog title="Dicas com o ChatGPT" close={() => toggle(false)}>
          <div className="stack">
            <p>
              O Tigre não envia dados ao ChatGPT. Confira a pergunta e, se quiser, copie e cole no
              serviço externo. Os nomes dos lançamentos ficam fora da pergunta.
            </p>
            <label className="check">
              <input
                type="checkbox"
                checked={include}
                onChange={(e) => {
                  setInclude(e.target.checked)
                  setCopy('')
                }}
              />
              Incluir valores da renda e das despesas
            </label>
            <textarea
              rows={8}
              readOnly
              value={prompt}
              onFocus={(e) => e.target.select()}
              aria-label="Pergunta para o ChatGPT"
            />
            <button
              className="primary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(prompt)
                  setCopy('Pergunta copiada. Cole no ChatGPT para receber suas dicas.')
                } catch {
                  setCopy('Selecione o texto e copie manualmente.')
                }
              }}
            >
              <Copy />
              Copiar pergunta
            </button>
            {copy && <small role="status">{copy}</small>}
            <a className="soft" href="https://chatgpt.com/" target="_blank" rel="noreferrer">
              Abrir ChatGPT
              <ExternalLink />
            </a>
          </div>
        </Dialog>
      )}
    </div>
  )
}
