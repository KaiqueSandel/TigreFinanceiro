'use client'
import { createContext, useContext, useEffect, useRef, type ReactNode, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  CarFront,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  CreditCard,
  Droplet,
  Eye,
  EyeOff,
  GraduationCap,
  HeartPulse,
  House,
  Info,
  Landmark,
  Popcorn,
  Receipt,
  Send,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Utensils,
  Wallet,
  Wifi,
  X,
  Zap,
  CalendarDays,
  TriangleAlert,
  Ellipsis,
} from 'lucide-react'
import {
  dateBR,
  colors,
  label,
  names,
  month,
  shift,
  shortDate,
  sum,
  type Item,
  totals,
} from '@/lib/money'
export type Summary = ReturnType<typeof totals>
export type Money = (n: number) => string
export const Saving = createContext({ busy: false, error: '' })
export function Dialog({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  const saving = useContext(Saving)
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      d.close()
      document.body.style.overflow = before
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modal">
        <div className="row between modalTitle">
          <h2>{title}</h2>
          <button className="icon" aria-label="Fechar" onClick={close}>
            <X />
          </button>
        </div>
        {saving.error && (
          <div className="alert red savealert" role="alert">
            {saving.error}
          </div>
        )}
        <div inert={saving.busy}>{children}</div>
        {saving.busy && (
          <div className="saving" role="status">
            Salvando…
          </div>
        )}
      </div>
    </dialog>
  )
}
export function MonthPicker({ m, setM, now }: { m: string; setM: (s: string) => void; now: string }) {
  const [open, toggle] = useState(false)
  const [year, setYear] = useState(+m.slice(0, 4))
  return (
    <div className="month row">
      <button
        className="icon"
        aria-label="Mês anterior"
        disabled={m === '1900-01'}
        onClick={() => setM(month(shift(m, -1)))}
      >
        <ChevronLeft />
      </button>
      <button
        className="monthName row"
        onClick={() => {
          setYear(+m.slice(0, 4))
          toggle(true)
        }}
      >
        <CalendarDays />
        {label(m)}
      </button>
      <button
        className="icon"
        aria-label="Próximo mês"
        disabled={m === '2199-12'}
        onClick={() => setM(month(shift(m, 1)))}
      >
        <ChevronRight />
      </button>
      {open && (
        <Dialog title="Escolha o mês" close={() => toggle(false)}>
          <div className="row between">
            <button
              className="icon"
              aria-label="Ano anterior"
              disabled={year <= 1900}
              onClick={() => setYear(year - 1)}
            >
              <ChevronLeft />
            </button>
            <h2>{year}</h2>
            <button
              className="icon"
              aria-label="Próximo ano"
              disabled={year >= 2199}
              onClick={() => setYear(year + 1)}
            >
              <ChevronRight />
            </button>
          </div>
          <div className="months">
            {names.map((s, i) => {
              let value = year + '-' + String(i + 1).padStart(2, '0')
              return (
                <button
                  key={s}
                  className={m === value ? 'primary' : 'soft'}
                  onClick={() => {
                    setM(value)
                    toggle(false)
                  }}
                >
                  {s.slice(0, 3)}
                </button>
              )
            })}
          </div>
          <button
            className="textbtn"
            onClick={() => {
              setM(month(now))
              toggle(false)
            }}
          >
            Ir para este mês
          </button>
        </Dialog>
      )}
    </div>
  )
}
export function ItemIcon({ x }: { x: Item }) {
  let icon =
    (
      {
        Moradia: House,
        Alimentação: Utensils,
        Transporte: CarFront,
        Compras: ShoppingBag,
        Lazer: Popcorn,
        Saúde: HeartPulse,
        Dívidas: Landmark,
        Cartão: CreditCard,
        Educação: GraduationCap,
        Outros: Receipt,
        Receitas: CircleDollarSign,
      } as Record<string, typeof House>
    )[x.category] || Wallet
  let color = colors[x.category] || '#a577fd'
  if (/energia|luz/i.test(x.name)) {
    icon = Zap
    color = '#ffbf58'
  } else if (/internet|wi-fi/i.test(x.name)) {
    icon = Wifi
    color = '#639eff'
  } else if (/água/i.test(x.name)) {
    icon = Droplet
    color = '#62a1ff'
  } else if (/cartão|fatura/i.test(x.name) || x.type === 'Fatura do cartão') {
    icon = CreditCard
    color = '#b580ff'
  } else if (/supermercado|atacad/i.test(x.name)) icon = ShoppingCart
  else if (/celular|telefone/i.test(x.name)) icon = Smartphone
  else if (/plano de saúde/i.test(x.name)) color = '#4ddbb4'
  const I = icon
  return (
    <span className="itemicon" style={{ color, backgroundColor: color + '1a' }}>
      <I />
    </span>
  )
}
export function Line({
  x,
  now,
  show,
  fmt,
  mode = 'normal',
}: {
  x: Item
  now: string
  show: (item: Item) => void
  fmt: Money
  mode?: 'due' | 'normal' | 'recent'
}) {
  let due =
    x.day === now
      ? 'Hoje'
      : shortDate(x.day) + (x.day.slice(0, 4) !== now.slice(0, 4) ? ' ' + x.day.slice(0, 4) : '')
  let late = !x.paid && x.day < now
  const detail = x.count ? ' · ' + x.index + '/' + x.count : ''
  return (
    <button className={'line ' + mode} onClick={() => show(x)}>
      <ItemIcon x={x} />
      <span className="lineName">
        <b>{x.name}</b>
        <small className={late ? 'red' : ''}>
          {x.scheduled && mode === 'due'
            ? 'Agendado para ' + due
            : mode === 'due'
              ? (late ? 'Venceu em ' + due : due === 'Hoje' ? 'Vence hoje' : 'Vence em ' + due) + detail
              : (mode === 'recent' ? x.category : dateBR(x.day) + ' · ' + x.category) + detail}
        </small>
      </span>
      {mode === 'recent' && <span className="lineDate">{due}</span>}
      {mode !== 'due' && (
        <span
          className={
            'status ' + (x.scheduled ? 'scheduled' : x.paid ? 'green' : late ? 'red' : 'amber')
          }
        >
          {x.scheduled
            ? 'Agendado'
            : x.paid
              ? x.income
                ? 'Recebido'
                : 'Pago'
              : late
                ? 'Em atraso'
                : 'Pendente'}
        </span>
      )}
      <span className={'lineVal ' + (x.income ? 'green' : '')}>
        {(mode !== 'due' || x.scheduled) && (x.income ? '+ ' : '− ')}
        {fmt(x.cents)}
      </span>
      {mode !== 'due' && <Ellipsis className="more" />}
    </button>
  )
}
export function Quick({ submit, full = false }: { submit: (s: string) => void; full?: boolean }) {
  const [value, set] = useState('')
  const [compact, narrow] = useState(false)
  useEffect(() => {
    const size = window.matchMedia('(max-width:365px)')
    const update = () => narrow(size.matches)
    update()
    size.addEventListener('change', update)
    return () => size.removeEventListener('change', update)
  }, [])
  return (
    <form
      className={'quick row ' + (full ? 'full' : '')}
      onSubmit={(e) => {
        e.preventDefault()
        if (value.trim()) {
          submit(value.trim())
          set('')
        }
      }}
    >
      <span className="magic">
        <Sparkles />
      </span>
      <input
        className="quickInput"
        aria-label="Mensagem para o Tigre"
        placeholder={
          full
            ? 'Escreva uma mensagem…'
            : compact
              ? 'Ex.: 45,90 no mercado'
              : 'Ex.: Gastei 45,90 no supermercado'
        }
        value={value}
        onChange={(e) => set(e.target.value)}
        required
        maxLength={240}
      />
      <button className="primary send" aria-label="Enviar mensagem">
        <Send />
      </button>
    </form>
  )
}
export function Balance({
  t,
  fmt,
  hidden,
  toggle,
  explain,
}: {
  t: Summary
  fmt: Money
  hidden: boolean
  toggle: () => void
  explain: () => void
}) {
  return (
    <div className="card balance">
      <div className="balMain">
        <div className="row balLabel">
          Saldo disponível{' '}
          <button
            aria-label={hidden ? 'Exibir valores' : 'Ocultar valores'}
            className="icon"
            onClick={toggle}
          >
            {hidden ? <EyeOff /> : <Eye />}
          </button>
        </div>
        <strong className={'bigmoney ' + (fmt(t.available).length > 13 ? 'long' : '')}>
          {fmt(t.available)}
        </strong>
        {(t.scheduledIn > 0 || t.scheduledOut > 0) && (
          <button className="projected" onClick={explain}>
            Saldo previsto <b>{fmt(t.free)}</b>
          </button>
        )}
      </div>
      <button className="balFoot" onClick={explain} aria-label="Entender renda e saldo devedor">
        <span className="metric">
          <i className="positive">
            <ArrowUpRight />
          </i>
          <span>
            Renda {t.extra ? 'total' : 'mensal'}
            <b>{fmt(t.income)}</b>
          </span>
        </span>
        <span className="metric">
          <i className="negative">
            <ArrowDownLeft />
          </i>
          <span>
            Saldo devedor<b>{fmt(t.debt)}</b>
          </span>
        </span>
      </button>
    </div>
  )
}
export function Health({ t, fmt, explain }: { t: Summary; fmt: Money; explain: () => void }) {
  const pct = Math.min(t.used, 100)
  const p = (v: number) => [
    120 - 105 * Math.cos((v * Math.PI) / 100),
    122 - 105 * Math.sin((v * Math.PI) / 100),
  ]
  const [x, y] = p(pct)
  const tone = t.used >= 80 ? 'red' : t.used >= 70 ? 'amber' : 'green'
  return (
    <section className="card health">
      <div className="row between">
        <button className="flatTitle" onClick={explain}>
          Orçamento mensal <Info />
        </button>
        <span className={'status ' + tone}>
          {tone === 'green' ? <CheckCircle2 /> : <TriangleAlert />}
          {t.health}
        </span>
      </div>
      <div className="meter">
        <svg
          viewBox="0 0 240 135"
          role="img"
          aria-label={t.used.toFixed(1) + '% da renda comprometida'}
        >
          <defs>
            <linearGradient id="fill">
              <stop stopColor="#7543ff" />
              <stop offset=".59" stopColor="#b663fe" />
              <stop offset=".86" stopColor="#ef64cf" />
              <stop offset="1" stopColor="#fb607a" />
            </linearGradient>
          </defs>
          <g fill="none" strokeWidth="17" strokeLinecap="round">
            <path d="M15 122 A105 105 0 0 1 225 122" stroke="#303036" />
            {pct > 0 && <path d={`M15 122 A105 105 0 0 1 ${x} ${y}`} stroke="url(#fill)" />}
          </g>
          <path d="M197.3 65.8 L213.9 53.8" stroke="#c4bfda" strokeWidth="2" strokeDasharray="3 2" />
          {pct > 0 && <circle cx={x} cy={y} r="8" fill="#b661fb" stroke="#fff" strokeWidth="4" />}
        </svg>
        <div className="meterText">
          <strong>{t.used > 999 ? '999+' : Math.floor(t.used)}%</strong>
          <small>da renda</small>
        </div>
      </div>
      <div className="safeline row between">
        <span>Limite seguro (80%)</span>
        <b>{fmt(t.limit)}</b>
      </div>
    </section>
  )
}
export function Categories({
  t,
  fmt,
  choose,
}: {
  t: Summary
  fmt: Money
  choose: (s: string) => void
}) {
  const all = Array.from(new Set(t.expenses.map((x) => x.category)))
    .map((name) => ({ name, value: sum(t.expenses.filter((x) => x.category === name)) }))
    .sort((a, b) => b.value - a.value)
  const cats =
    all.length > 5
      ? [
          ...all.slice(0, 4),
          { name: 'Mais categorias', value: all.slice(4).reduce((a, b) => a + b.value, 0) },
        ]
      : all
  let offset = 0
  const color = (s: string) => colors[s] || '#8489fb'
  return (
    <section className="card panel cats">
      <div className="row between">
        <h2>Gastos por categoria</h2>
        <button className="textbtn" onClick={() => choose('')}>
          Ver detalhes
        </button>
      </div>
      {t.spent ? (
        <div className="chart">
          <button className="donut" onClick={() => choose('')} aria-label="Ver todas as despesas">
            <svg viewBox="0 0 200 200">
              {cats.map((c) => {
                const start = offset,
                  len = (c.value / t.spent) * 100,
                  gap = cats.length > 1 ? Math.min(0.65, len * 0.12) : 0
                offset += len
                return (
                  <circle
                    key={c.name}
                    cx="100"
                    cy="100"
                    r="86"
                    fill="none"
                    stroke={color(c.name)}
                    strokeWidth="23"
                    pathLength="100"
                    strokeDasharray={`${len - gap} ${100 - len + gap}`}
                    strokeDashoffset={-start}
                    transform="rotate(-90 100 100)"
                  />
                )
              })}
            </svg>
            <span>
              <small>Total gasto</small>
              <b>{fmt(t.spent)}</b>
            </span>
          </button>
          <div className="legend">
            {cats.map((c) => (
              <button className="row" key={c.name} onClick={() => choose(colors[c.name] ? c.name : '')}>
                <i style={{ background: color(c.name) }} />
                {c.name}
                <b>{fmt(c.value)}</b>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <Empty title="Nenhuma despesa no mês" body="Registre o primeiro gasto para ver o gráfico." />
      )}
    </section>
  )
}
export function Empty({ title, body }: { title: string; body?: string }) {
  return (
    <div className="empty">
      <Receipt />
      <b>{title}</b>
      {body && <small>{body}</small>}
    </div>
  )
}
export function Warning({ t, fmt }: { t: Summary; fmt: Money }) {
  if (t.used < 70) return null
  return (
    <section className={'alert row ' + (t.used >= 80 ? 'red' : 'amber')}>
      <TriangleAlert />
      <div>
        <b>
          {t.used >= 100
            ? 'A renda do mês está totalmente comprometida.'
            : t.used >= 80
              ? 'Você atingiu o limite seguro de 80%.'
              : 'Você está perto do limite seguro.'}
        </b>
        <p>
          {t.used >= 80
            ? (t.free < 0 ? 'Faltam ' + fmt(-t.free) + ' para cobrir as despesas. ' : '') +
              'Priorize as contas essenciais e revise as próximas parcelas antes de assumir outras despesas.'
            : 'Restam ' +
              fmt(t.limit - t.spent) +
              ' até 80% da renda. Confira os vencimentos antes de gastar.'}
        </p>
      </div>
    </section>
  )
}
