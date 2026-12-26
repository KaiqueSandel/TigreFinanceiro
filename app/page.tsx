'use client'
import { version } from '../package.json'
import { useEffect, useState, useRef } from 'react'
import {
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  CircleUserRound,
  Clock3,
  Download,
  FileUp,
  Info,
  Landmark,
  LayoutDashboard,
  FileBarChart,
  Target,
  HardDrive,
  ShieldCheck,
  Menu,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  Settings,
  Sparkles,
  Trash2,
  TrendingUp,
  UserRound,
  WalletCards,
  X,
} from 'lucide-react'
import {
  asc,
  month,
  label,
  today,
  days,
  cash,
  dateBR,
  normalize,
  parseLine,
  settleDue,
  wantsSchedule,
  colors,
  sum,
  deleteMatch,
  totals,
  sample,
  baseIncome,
  type Item,
  type Ledger,
} from '@/lib/money'
import {
  Saving,
  Balance,
  Categories,
  Dialog,
  Health,
  MonthPicker,
  Line,
  Quick,
  Empty,
  Warning,
  ItemIcon,
} from './ui'
import { EntryForm, Importer, Remove, Setup, type EntryParams } from './forms'
import { Learn, Reminder, useDaily, download } from './tools'
import { CloudPanel } from './cloud-panel'
import { android, desktop, readLocal, writeLocal } from '@/lib/local'
import { analyze } from '@/lib/analysis'
import { Report, Plan, Copies } from './extras'
const nav = [
  { name: 'Visão geral', icon: LayoutDashboard },
  { name: 'Lançamentos', icon: ReceiptText },
  { name: 'Contas e parcelas', icon: WalletCards },
  { name: 'Agenda futura', icon: CalendarDays },
  { name: 'Assistente Tigre', icon: Sparkles },
  { name: 'Investimentos', icon: TrendingUp },
  { name: 'Configurações', icon: Settings },
  { name: 'Relatório mensal', icon: FileBarChart },
  { name: 'Planejamento', icon: Target },
]
type Tab = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
type Popup =
  | 'setup'
  | 'profile'
  | 'entry'
  | 'delete'
  | 'view'
  | 'calc'
  | 'bell'
  | 'reminder'
  | 'help'
  | 'import'
  | 'daily'
  | 'install'
  | 'copies'
  | null
const defaultQuery = { key: '', cat: '', status: '' }
type Save = (v: Ledger, note: string, after?: () => void) => void
export default function App() {
  const [now, updateNow] = useState('')
  const previousDay = useRef('')
  const [data, set] = useState<Ledger | null>(null)
  const [demo, setDemo] = useState(true)
  const [syncSession, resetSync] = useState(0)
  const [rev, setRev] = useState(0)
  const [error, setError] = useState('')
  const [saveError, saveProblem] = useState('')
  const [busy, block] = useState(false)
  const [tab, go] = useState<Tab>(0)
  const [m, setM] = useState('')
  const [hidden, hide] = useState(false)
  const [mobile, drawer] = useState(false)
  const [modal, setModal] = useState<Popup>(null)
  const [entry, setEntry] = useState<EntryParams>({})
  const [viewId, setViewId] = useState('')
  const [removing, setRemove] = useState<Item[]>([])
  const [query, filter] = useState(defaultQuery)
  const [flash, say] = useState('')
  const [reminder, remind] = useState('')
  const [daily, setDaily] = useState(false)
  const [seen, read] = useState(false)
  const [messages, msg] = useState<{ question: string; answer: string }[]>([])
  const [limit, setLimit] = useState(60)
  const [period, selectPeriod] = useState('')
  const locked = useRef(false)
  useEffect(() => {
    const d = today()
    if (!desktop && !android && 'serviceWorker' in navigator)
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    let ok = true
    readLocal()
      .then((x) => {
        if (!ok) return
        updateNow(d)
        setM(month(d))
        try {
          remind(localStorage.getItem('tigre.reminder') || '')
          hide(localStorage.getItem('tigre.hidden') === '1')
        } catch {}
        setRev(x?.rev || 0)
        setDemo(!x)
        set(x?.data || sample(d))
        if (new URLSearchParams(location.search).get('registrar')) setModal(x ? 'entry' : 'setup')
      })
      .catch((e) => {
        if (ok) setError('Falha ao ler o orçamento local. ' + e.message)
      })
    return () => {
      ok = false
    }
  }, [])
  useDaily(
    reminder,
    (day) => {
      const prev = previousDay.current
      if (prev && month(prev) !== month(day))
        setM((old) => (old === month(prev) ? month(day) : old))
      previousDay.current = day
      updateNow(day)
    },
    () => {
      setDaily(true)
      read(false)
    },
  )
  const popup = modal ?? (daily && data && !busy ? 'daily' : null)
  function pop(next: Popup) {
    if (popup === 'daily') setDaily(false)
    saveProblem('')
    setModal(next)
  }
  useEffect(() => {
    if (!flash) return
    const id = setTimeout(() => say(''), 4400)
    return () => clearTimeout(id)
  }, [flash])
  useEffect(() => {
    if (!mobile) return
    function exit(e: KeyboardEvent) {
      if (e.key === 'Escape') drawer(false)
    }
    window.addEventListener('keydown', exit)
    return () => window.removeEventListener('keydown', exit)
  }, [mobile])
  if (!data || !m)
    return (
      <main className="loading">
        <img alt="" src="/favicon.svg" width="58" />
        <b>{error || 'Tigre Financeiro'}</b>
        {error && (
          <button className="primary" onClick={() => location.reload()}>
            Tentar novamente
          </button>
        )}
      </main>
    )
  const db = settleDue(data, now)
  const view = viewId ? db.items.find((x) => x.id === viewId) : undefined
  const t = totals(db, m)
  const cur = totals(db, month(now))
  const pending = db.items.filter((x) => !x.paid && !x.income).sort(asc)
  const upcoming = db.items
    .filter((x) => !x.paid && x.day >= now && (!x.income || x.scheduled))
    .sort(asc)
  const past = pending.filter((x) => x.day < now)
  const soon = pending.filter((x) => x.day <= days(now, 7))
  const close = () => {
    if (!locked.current) pop(null)
  }
  const fmt = (n: number) => (hidden ? 'R$ ••••' : cash(n))
  const save: Save = async (next, note, after) => {
    if (locked.current) return
    next = settleDue(next, today())
    const starting = demo && (popup === 'setup' || popup === 'copies')
    locked.current = true
    block(true)
    saveProblem('')
    try {
      if (!demo || starting) {
        setRev(await writeLocal(next, rev))
        if (starting) {
          setDemo(false)
          msg([])
          setM(month(now))
          go(0)
          read(false)
        }
      }
      set(next)
      pop(null)
      after?.()
      say(note + (demo && !starting ? ' · Demonstração' : ''))
    } catch (e) {
      const why = (e as Error).message || 'Não foi possível salvar neste aparelho.'
      saveProblem(why)
      if (!popup) say(why)
    } finally {
      block(false)
      locked.current = false
    }
  }
  function navigate(id: number) {
    go(id as Tab)
    drawer(false)
    pop(null)
    filter(defaultQuery)
    setLimit(60)
    selectPeriod('')
    window.scrollTo({ top: 0 })
  }
  function edit(params: EntryParams = {}) {
    setEntry(params)
    pop('entry')
  }
  function show(x: Item) {
    setViewId(x.id)
    pop('view')
  }
  function remove(xs: Item[]) {
    setRemove(xs)
    pop('delete')
  }
  function choose(category: string) {
    navigate(1)
    filter({ key: '', cat: category, status: 'Despesas' })
  }
  function scheduledNote(x: Item) {
    return (
      (x.income ? 'Entrada agendada' : 'Saída agendada') +
      ' para ' +
      dateBR(x.day) +
      ' · ' +
      fmt(x.cents)
    )
  }
  function update(xs: Item[]) {
    const was = entry.edit
    const next = was ? db.items.map((x) => (x.id === was.id ? xs[0] : x)) : [...xs, ...db.items]
    const focus = xs.find((x) => !x.paid && x.day >= now) || xs[0]
    save(
      { ...db, items: next },
      focus.scheduled
        ? scheduledNote(focus)
        : was
          ? 'Lançamento atualizado'
          : xs.length > 1
            ? xs.length + ' parcelas cadastradas'
            : 'Lançamento salvo',
      () => {
        if (focus.scheduled && tab !== 1) {
          if (tab === 3) {
            selectPeriod('')
            setLimit(60)
          }
          if (tab === 4)
            msg((prev) => [
              ...prev,
              {
                question: 'Confirmar agendamento',
                answer: scheduledNote(focus) + ' · ' + focus.name,
              },
            ])
          return
        }
        if (tab === 1 || tab === 0 || tab === 5) {
          setM(month(focus.day))
          filter(defaultQuery)
        }
        if (tab === 3) selectPeriod('')
        if (!was && tab === 2 && xs.length === 1 && (xs[0].paid || xs[0].income)) {
          navigate(1)
          setM(month(focus.day))
        }
      },
    )
  }
  function send(s: string) {
    function answer(a: string) {
      msg((prev) => [...prev, { question: s, answer: a }])
      if (tab !== 4) say(a)
    }
    if (
      /^(?:ver |mostrar |meus )?(?:agendamentos|agenda futura|lancamentos futuros)[?.!]*$/.test(
        normalize(s),
      )
    ) {
      navigate(3)
      return
    }
    const matches = deleteMatch(s, db.items)
    if (matches) {
      if (!matches.length)
        return answer('Não encontrei. Tente “excluir supermercado” ou “apagar último lançamento”.')
      answer('Confira o lançamento antes de excluir.')
      remove(matches)
      return
    }
    if (/^(saldo|qual (e )?(o |meu )?saldo|quanto (posso gastar|sobrou|gastei))/.test(normalize(s)))
      return answer(
        label(m) +
          ' · Disponível ' +
          fmt(t.available) +
          ' · Previsto ' +
          fmt(t.free) +
          ' · Despesas ' +
          fmt(t.spent) +
          '.',
      )
    if (/\b(parcelas?|vezes)\b|\d+\s*x\b/i.test(s)) {
      edit({ bill: true })
      return answer('Informe a data da compra e confira os vencimentos no formulário.')
    }
    const result = parseLine(s, now)
    if (!result && wantsSchedule(s))
      return answer(
        'Nada foi agendado. Use uma entrada ou saída por mensagem, com valor e data futura. Experimente “Agende uma saída de 150 para amanhã”.',
      )
    if (!result)
      return answer(
        'Informe valor e local, como “Gastei 45,90 no supermercado”. Envie um lançamento por vez.',
      )
    if (result.income && /sal[aá]rio/i.test(result.name)) {
      edit({ draft: result })
      return answer('Confira se essa entrada já está na renda mensal.')
    }
    const x = { ...result, id: crypto.randomUUID() }
    if (x.scheduled) {
      const same = db.items.some(
        (i) =>
          i.scheduled &&
          i.income === x.income &&
          i.day === x.day &&
          i.cents === x.cents &&
          normalize(i.name) === normalize(x.name),
      )
      if (same)
        return answer(
          'Já existe um agendamento igual na Agenda futura. Para repetir, use Novo lançamento.',
        )
      const note = scheduledNote(x)
      return save({ ...db, items: [x, ...db.items] }, note, () => {
        msg((prev) => [
          ...prev,
          {
            question: s,
            answer:
              note +
              ' · ' +
              x.name +
              '. O saldo disponível só muda nessa data. Confira na Agenda futura.',
          },
        ])
      })
    }
    const note = x.name + ' · ' + fmt(x.cents) + ' · ' + x.category
    save({ ...db, items: [x, ...db.items] }, 'Registrado · ' + note, () => {
      setM(month(x.day))
      msg((prev) => [
        ...prev,
        { question: s, answer: 'Registrado em ' + dateBR(x.day) + ' · ' + note },
      ])
    })
  }
  function toggle() {
    hide(!hidden)
    try {
      localStorage.setItem('tigre.hidden', hidden ? '0' : '1')
    } catch {}
  }
  async function exportData() {
    const escape = (s: string) =>
      '"' + (/^[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
    const rows = db.items.map((x) =>
      [
        dateBR(x.day),
        escape(x.name),
        (((x.income ? 1 : -1) * x.cents) / 100).toFixed(2).replace('.', ','),
        escape(x.category),
        escape(x.type),
        x.scheduled ? 'Agendado' : x.paid ? (x.income ? 'Recebido' : 'Pago') : 'Pendente',
        x.count ? x.index + '/' + x.count : '',
        x.bought ? dateBR(x.bought) : '',
      ].join(';'),
    )
    await download(
      '\uFEFFData;Descrição;Valor;Categoria;Tipo;Situação;Parcela;Compra\r\n' + rows.join('\r\n'),
      'Tigre-lancamentos.csv',
      'text/csv;charset=utf-8',
    ).catch((e) => say(e.message))
  }
  function line(x: Item, mode: 'due' | 'normal' | 'recent' = 'normal') {
    return <Line key={x.id} x={x} show={show} fmt={fmt} now={now} mode={mode} />
  }
  function heading(title: string, action?: string, onClick?: () => void) {
    return (
      <div className="row between">
        <h2>{title}</h2>
        {action && (
          <button className="textbtn" onClick={onClick}>
            {action}
          </button>
        )}
      </div>
    )
  }
  function more() {
    return (
      <button className="soft" onClick={() => setLimit((n) => n + 60)}>
        Exibir mais
      </button>
    )
  }
  const links = nav.map(({ name, icon: I }, i) => (
    <button
      key={name}
      className={tab === i ? 'active' : ''}
      onClick={() => navigate(i)}
      aria-current={tab === i ? 'page' : undefined}
    >
      <I />
      {name}
    </button>
  ))
  const hasMonth = [0, 1, 5, 7, 8].includes(tab)
  const picker = (
    <MonthPicker
      m={m}
      now={now}
      setM={(v) => {
        setM(v)
        setLimit(60)
      }}
    />
  )
  const filtered = t.items.filter(
    (x) =>
      normalize(x.name + ' ' + x.type).includes(normalize(query.key)) &&
      (!query.cat || x.category === query.cat) &&
      (!query.status ||
        (query.status === 'Despesas'
          ? !x.income
          : query.status === 'Receitas'
            ? x.income
            : query.status === 'Agendados'
              ? !!x.scheduled
              : query.status === 'Pagos'
                ? x.paid
                : !x.paid)),
  )
  const future = db.items.filter((x) => x.day >= now && !x.paid).sort(asc)
  const dated = future.filter((x) => !period || x.day.startsWith(period))
  const series = new Set<string>()
  const accounts = [...db.items]
    .sort(asc)
    .filter((x) => x.group)
    .map((x) => x.group!)
    .filter((g) => {
      if (series.has(g)) return false
      series.add(g)
      return true
    })
    .map((g) => db.items.filter((x) => x.group === g).sort((a, b) => a.index! - b.index!))
    .sort((a, b) => Number(a.every((x) => x.paid)) - Number(b.every((x) => x.paid)))

  const sideActions = (
    <>
      <button onClick={() => pop('help')}>
        <CircleHelp />
        Ajuda
      </button>
      {links[6]}
    </>
  )
  const jumpProfile = () => {
    drawer(false)
    pop(demo ? 'setup' : 'profile')
  }
  const profileAction = demo ? 'Usar meus dados' : 'Editar perfil'
  const avatar = demo ? (
    <UserRound />
  ) : (
    db.name
      .split(' ')
      .slice(0, 2)
      .map((n) => n[0])
      .join('')
      .toUpperCase()
  )
  const notices = (
    <button
      className="icon bell"
      aria-label="Notificações"
      onClick={() => {
        pop('bell')
        read(true)
      }}
    >
      <Bell />
      {!seen && (soon.length > 0 || cur.used >= 70) && <i />}
    </button>
  )
  return (
    <Saving.Provider value={{ busy, error: saveError }}>
      <div className="shell">
        {mobile && (
          <button className="shade" aria-label="Fechar menu" onClick={() => drawer(false)} />
        )}
        <aside className={mobile ? 'open' : ''}>
          <div className="brand" onClick={() => navigate(0)}>
            <img src="/favicon.svg" alt="" />
            <div>
              Tigre<span>Financeiro</span>
            </div>
            <button aria-label="Fechar menu" className="mobile icon">
              <X />
            </button>
          </div>
          <nav>
            {links.slice(0, 4)}
            <hr />
            {links[7]}
            {links[8]}
            {links[4]}
            {links[5]}
          </nav>
          <small className="betaVersion">3.0 · Versão de teste</small>
          <nav className="foot">{sideActions}</nav>
          <button className="user" onClick={jumpProfile}>
            <i>{avatar}</i>
            <span>
              <b>{db.name}</b>
              <small>{profileAction}</small>
            </span>
            <ChevronRight />
          </button>
        </aside>
        <main className="main">
          <header className="row">
            <button aria-label="Menu" className="mobile icon" onClick={() => drawer(true)}>
              <Menu />
            </button>
            <h1>{nav[tab].name}</h1>
            <div className="desktop monthPlace">{hasMonth && picker}</div>
            {tab === 0 && (
              <button
                aria-label="Gerar relatório"
                title="Gerar relatório"
                className="soft desktop reportButton"
                onClick={() => navigate(7)}
              >
                <FileBarChart />
                Gerar relatório
              </button>
            )}
            {notices}
            <button
              className="primary add"
              aria-label={tab === 2 ? 'Nova conta' : 'Novo lançamento'}
              onClick={() => edit(tab === 2 ? { bill: true } : tab === 3 ? { future: true } : {})}
            >
              <Plus />
              <span>{tab === 2 ? 'Nova conta' : 'Novo lançamento'}</span>
            </button>
          </header>
          <div className="mobile mobileSub">
            {hasMonth && picker}
            {tab === 0 && (
              <button className="textbtn" onClick={() => navigate(7)}>
                <FileBarChart />
                Relatório
              </button>
            )}
          </div>
          <CloudPanel
            key={syncSession}
            visible={tab === 6}
            local={demo ? null : data}
            rev={rev}
            blocked={!!popup || busy}
            go={() => navigate(6)}
            save={async (next) => {
              if (locked.current) throw Error('Gravação em andamento')
              locked.current = true
              block(true)
              try {
                setRev(await writeLocal(next, rev))
                set(next)
                setDemo(false)
                msg([])
                filter(defaultQuery)
                say('Perfil atualizado pela sincronização')
              } finally {
                locked.current = false
                block(false)
              }
            }}
          />
          {demo && (
            <div className="demoBanner row between wrap">
              <span>
                <b>Modo de demonstração</b>
                <small>Alterações nos exemplos são temporárias.</small>
              </span>
              <div className="row wrap">
                <button className="textbtn" onClick={() => pop('copies')}>
                  Restaurar ou migrar
                </button>
                <button className="soft" onClick={jumpProfile}>
                  Criar perfil local
                </button>
              </div>
            </div>
          )}
          {tab === 0 && (
            <div className="overview">
              <div className="columns top">
                <Balance
                  t={t}
                  fmt={fmt}
                  hidden={hidden}
                  toggle={toggle}
                  explain={() => pop('calc')}
                />
                <Health t={t} fmt={fmt} explain={() => pop('calc')} />
              </div>
              <Warning t={t} fmt={fmt} />
              {past.length > 0 && (
                <button className="alert red row" onClick={() => navigate(2)}>
                  <Clock3 />
                  <span>
                    Há {past.length} {past.length === 1 ? 'conta vencida' : 'contas vencidas'} no
                    valor de {fmt(sum(past))}. Revisar agora
                  </span>
                </button>
              )}
              {analyze(db, m, now)
                .limits.filter((l) => l.ratio >= 80)
                .map((l) => (
                  <button
                    key={l.name}
                    className={'alert row ' + (l.ratio >= 100 ? 'red' : 'amber')}
                    onClick={() => navigate(8)}
                  >
                    <Target />
                    <span>
                      {l.name} · {Math.floor(l.ratio)}% do limite de {fmt(l.cap)}. Revisar
                      planejamento
                    </span>
                  </button>
                ))}

              <Quick submit={send} />
              <div className="columns charts">
                <Categories t={t} fmt={fmt} choose={choose} />
                <section className="card panel upcoming">
                  {heading('Próximos lançamentos', 'Ver todas', () => navigate(3))}
                  {upcoming.length ? (
                    upcoming.slice(0, 4).map((x) => line(x, 'due'))
                  ) : (
                    <Empty
                      title="Nada previsto"
                      body="As próximas contas e agendamentos aparecerão aqui."
                    />
                  )}
                </section>
              </div>
              <section className="card panel recent">
                {heading('Últimos lançamentos', 'Ver todos', () => navigate(1))}
                {t.items.length ? (
                  db.items
                    .filter((x) => x.day.startsWith(m))
                    .slice(0, 5)
                    .map((x) => line(x, 'recent'))
                ) : (
                  <Empty title="Nenhum lançamento neste mês" />
                )}
              </section>
            </div>
          )}
          {tab === 1 && (
            <div className="stack gap">
              <section className="card panel stack">
                {heading('Movimentações do mês', 'Exportar CSV', exportData)}
                <div className="filters">
                  <label className="search">
                    <Search />
                    <input
                      placeholder="Buscar lançamento"
                      aria-label="Buscar lançamento"
                      value={query.key}
                      onChange={(e) => filter({ ...query, key: e.target.value })}
                    />
                  </label>
                  <select
                    aria-label="Filtrar por categoria"
                    value={query.cat}
                    onChange={(e) => filter({ ...query, cat: e.target.value })}
                  >
                    <option value="">Todas as categorias</option>
                    {Object.keys(colors).map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Filtrar por situação"
                    value={query.status}
                    onChange={(e) => filter({ ...query, status: e.target.value })}
                  >
                    <option value="">Todos</option>
                    {['Despesas', 'Receitas', 'Agendados', 'Pendentes', 'Pagos'].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="row between">
                  <small>
                    {filtered.length} {filtered.length === 1 ? 'lançamento' : 'lançamentos'}
                  </small>
                  {Object.values(query).some(Boolean) && (
                    <button className="textbtn" onClick={() => filter(defaultQuery)}>
                      Limpar filtros
                    </button>
                  )}
                </div>
                <div>
                  {filtered.length ? (
                    filtered.slice(0, limit).map((x) => line(x))
                  ) : (
                    <Empty
                      title="Nenhum lançamento encontrado"
                      body="Verifique o mês e os filtros ou adicione um lançamento."
                    />
                  )}
                </div>
                {filtered.length > limit && more()}
              </section>
              <div className="row wrap">
                <button className="soft" onClick={() => pop('import')}>
                  <FileUp />
                  Importar do Mercado Pago
                </button>
                <button className="textbtn" onClick={() => pop('calc')}>
                  Como a renda entra no cálculo?
                </button>
              </div>
            </div>
          )}
          {tab === 2 && (
            <div className="stack gap">
              <section className="card panel stack">
                {heading('Parcelamentos', 'Adicionar', () => edit({ bill: true }))}
                {accounts.map((xs) => {
                  const x = xs[0],
                    left = xs.filter((i) => !i.paid)
                  return (
                    <details key={x.group} className="box">
                      <summary>
                        <span className="row grow">
                          <ItemIcon x={x} />
                          <span className="grow">
                            <b>{x.name}</b>
                            <small>
                              Compra em {dateBR(x.bought!)} · {x.count} parcelas
                            </small>
                          </span>
                          <b>{fmt(sum(left))}</b>
                        </span>
                        <ChevronDown />
                      </summary>
                      <p>
                        {left.length} em aberto · {xs.length - left.length} pagas ·{' '}
                        {x.count! - xs.length} excluídas
                      </p>
                      <div className="scrollList">{xs.map((x) => line(x))}</div>
                    </details>
                  )
                })}
                {!accounts.length && (
                  <Empty
                    title="Sem parcelamentos"
                    body="Adicione a data de compra, o valor e o número de parcelas."
                  />
                )}
              </section>
              <section className="card panel">
                {heading('Contas em aberto', fmt(sum(pending)), () => pop('calc'))}
                {pending.length ? (
                  pending.slice(0, limit).map((x) => line(x))
                ) : (
                  <Empty title="Tudo em dia" />
                )}
                {pending.length > limit && more()}
              </section>
            </div>
          )}
          {tab === 3 && (
            <div className="stack gap">
              <section className="card panel stack">
                <div className="row between wrap">
                  <h2>Contas e agendamentos</h2>
                  <select
                    className="fit"
                    value={period}
                    aria-label="Período futuro"
                    onChange={(e) => {
                      selectPeriod(e.target.value)
                      setLimit(60)
                    }}
                  >
                    <option value="">Todos os meses</option>
                    {Array.from(new Set(future.map((x) => month(x.day)))).map((d) => (
                      <option key={d} value={d}>
                        {label(d)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="agendaSum">
                  <span>
                    A receber <b className="green">{fmt(sum(dated.filter((x) => x.income)))}</b>
                  </span>
                  <span>
                    A pagar <b className="red">{fmt(sum(dated.filter((x) => !x.income)))}</b>
                  </span>
                </div>
                <small>
                  O Tigre registra os itens com a marca “Agendado” na data indicada. As outras
                  contas precisam de confirmação. Toque em um item para editar ou cancelar.
                </small>
                {dated.length ? (
                  Array.from(new Set(dated.slice(0, limit).map((x) => month(x.day)))).map((k) => (
                    <div className="period" key={k}>
                      <div className="row between">
                        <b>{label(k)}</b>
                        <small>{dated.filter((x) => x.day.startsWith(k)).length} em aberto</small>
                      </div>
                      {dated
                        .slice(0, limit)
                        .filter((x) => x.day.startsWith(k))
                        .map((x) => line(x))}
                    </div>
                  ))
                ) : (
                  <Empty
                    title="Sem lançamentos futuros"
                    body="Use Novo lançamento para agendar uma entrada ou uma saída."
                  />
                )}
                {dated.length > limit && more()}
              </section>
            </div>
          )}
          {tab === 4 && (
            <section className="card panel stack chat">
              <div className="row">
                <span className="magic">
                  <Sparkles />
                </span>
                <h2>Converse com o Tigre</h2>
              </div>
              <p>
                Registre uma compra, agende uma entrada ou saída, consulte o saldo ou peça para
                excluir um lançamento. Use uma mensagem por vez.
              </p>
              <div
                className="conversation"
                ref={(node) => {
                  if (node) node.scrollTop = node.scrollHeight
                }}
              >
                <div className="bubble">
                  Experimente “Gastei R$ 45,90 no supermercado” ou “Agende uma entrada de 200 de
                  freela para amanhã”. Para outra data, use “dia 30” ou dia/mês/ano.
                </div>
                {messages.map((a, i) => (
                  <div key={i}>
                    <div className="bubble mine">{a.question}</div>
                    <div className="bubble">{a.answer}</div>
                  </div>
                ))}
              </div>
              <div className="row wrap">
                {[
                  'Quanto gastei?',
                  'Qual meu saldo?',
                  'Ver agendamentos',
                  'Apagar último lançamento',
                ].map((s) => (
                  <button className="soft chip" key={s} onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
              <Quick submit={send} full />
              <small>
                O assistente reconhece comandos em português. A conversa termina ao recarregar a
                página.
              </small>
            </section>
          )}
          {tab === 5 && <Learn t={t} m={m} fmt={fmt} />}
          {tab === 7 && (
            <Report
              db={db}
              m={m}
              now={now}
              fmt={fmt}
              demo={demo}
              show={show}
              plan={() => navigate(8)}
              hidden={hidden}
              unhide={toggle}
            />
          )}
          {tab === 8 && <Plan key={m} db={db} m={m} now={now} fmt={fmt} save={save} edit={edit} />}
          {tab === 6 && (
            <div className="stack gap">
              <section className="card panel stack">
                <h2>Meu perfil</h2>
                <div className="row wrap localInfo">
                  <HardDrive />
                  <span className="grow">
                    <b>
                      {android
                        ? 'Armazenamento no Android'
                        : desktop
                          ? 'Armazenamento local no Windows'
                          : 'Armazenamento neste navegador'}
                    </b>
                    <small>Faça uma cópia antes de migrar ou conectar outro aparelho.</small>
                  </span>
                  <button className="soft" onClick={() => pop('copies')}>
                    <ShieldCheck />
                    Backup e recuperação
                  </button>
                </div>
                <div className="row box wrap">
                  <CircleUserRound className="purple" />
                  <span className="grow">
                    <b>{db.name}</b>
                    <small>
                      {demo
                        ? 'Dados de exemplo. Alterações são temporárias.'
                        : 'Renda mensal de ' + fmt(baseIncome(db, month(now)))}
                    </small>
                  </span>
                  <button className="primary" onClick={jumpProfile}>
                    {profileAction}
                  </button>
                </div>
                {demo && (
                  <button className="textbtn" onClick={() => pop('profile')}>
                    Testar outra renda na demonstração
                  </button>
                )}
              </section>
              <section className="card panel settings">
                {[
                  {
                    i: Bell,
                    n: 'Lembrete diário',
                    s: reminder ? 'Ativo às ' + reminder : 'Definir horário neste aparelho',
                    fn: () => pop('reminder'),
                  },
                  {
                    i: Landmark,
                    n: 'Mercado Pago',
                    s: 'Importar CSV no dispositivo',
                    fn: () => pop('import'),
                  },
                  {
                    i: Download,
                    n: 'Exportar lançamentos',
                    s: 'Arquivo CSV com todos os meses',
                    fn: exportData,
                  },
                  {
                    i: Plus,
                    n: android
                      ? 'Sobre o Tigre para Android'
                      : desktop
                        ? 'Sobre a versão Windows'
                        : 'Instalar aplicativo',
                    s: android
                      ? 'Tigre Financeiro 3.0 · Testes'
                      : desktop
                        ? 'Tigre Financeiro ' + version + ' · Windows x64'
                        : 'Acesso pelo celular ou computador',
                    fn: () => pop('install'),
                  },
                  {
                    i: Info,
                    n: 'Orçamento e alertas',
                    s: 'Entenda os limites e o saldo',
                    fn: () => pop('calc'),
                  },
                  {
                    i: CircleHelp,
                    n: 'Ajuda e acesso',
                    s: 'Perguntas frequentes',
                    fn: () => pop('help'),
                  },
                ].map(({ i: I, n, s, fn }) => (
                  <button key={n} className="row" onClick={fn}>
                    <I />
                    <span className="grow">
                      <b>{n}</b>
                      <small>{s}</small>
                    </span>
                    <ChevronRight />
                  </button>
                ))}
              </section>
            </div>
          )}
        </main>
        <div className="mobile bottom">
          {[0, 1, 2, 3, 4].map((i) => {
            const Icon = nav[i].icon
            return (
              <button key={i} className={tab === i ? 'active' : ''} onClick={() => navigate(i)}>
                <Icon />
                {['Início', 'Extrato', 'Contas', 'Agenda', 'Assistente'][i]}
              </button>
            )
          })}
        </div>
        {popup === 'copies' && (
          <Copies
            data={db}
            demo={demo}
            now={now}
            close={close}
            commit={(data) =>
              save(data, 'Dados restaurados neste dispositivo. Sincronização desconectada.', () => {
                resetSync((x) => x + 1)
                try {
                  localStorage.removeItem('tigre.sync.link')
                } catch {}
                navigate(0)
                setM(month(now))
                msg([])
              })
            }
          />
        )}
        {popup === 'entry' && (
          <EntryForm
            params={entry}
            data={db}
            now={now}
            start={m === month(now) || !hasMonth ? now : m + '-01'}
            close={close}
            save={update}
            remove={(x) => remove([x])}
          />
        )}
        {popup === 'delete' && (
          <Remove
            options={removing}
            all={db.items}
            close={close}
            confirm={(ids) =>
              save(
                { ...db, items: db.items.filter((x) => !ids.includes(x.id)) },
                ids.length > 1 ? 'Parcelas excluídas' : 'Lançamento excluído',
                () => {
                  if (tab === 4)
                    msg((prev) => [
                      ...prev,
                      {
                        question: 'Confirmar exclusão',
                        answer: 'Exclusão concluída. O orçamento foi atualizado.',
                      },
                    ])
                },
              )
            }
          />
        )}
        {popup === 'import' && (
          <Importer
            demo={demo}
            data={db}
            close={close}
            save={(items) =>
              save(
                { ...db, items: [...items, ...db.items] },
                items.length + ' lançamentos importados',
                () => {
                  navigate(1)
                  setM(month([...items].sort(asc).pop()!.day))
                },
              )
            }
          />
        )}
        {(popup === 'setup' || popup === 'profile') && (
          <Setup
            first={popup === 'setup'}
            data={db}
            close={close}
            now={now}
            save={(v) => save(v, popup === 'setup' ? 'Orçamento criado' : 'Perfil atualizado')}
          />
        )}
        {popup === 'view' && view && (
          <Dialog title="Detalhes do lançamento" close={close}>
            <div className="stack">
              <div className="row box">
                <ItemIcon x={view} />
                <span className="grow">
                  <b>{view.name}</b>
                  <small>
                    {view.scheduled
                      ? view.income
                        ? 'Entrada agendada'
                        : 'Saída agendada'
                      : view.type}
                  </small>
                </span>
                <strong>{fmt(view.cents)}</strong>
              </div>
              <div className="facts">
                {[
                  ['Categoria', view.category],
                  ['Data', dateBR(view.day)],
                  [
                    'Situação',
                    view.scheduled
                      ? 'Agendado'
                      : view.paid
                        ? view.income
                          ? 'Recebido'
                          : 'Pago'
                        : view.day < now
                          ? 'Em atraso'
                          : 'Pendente',
                  ],
                  ...(view.group
                    ? [
                        ['Compra', dateBR(view.bought!)],
                        ['Parcela', view.index + ' de ' + view.count],
                        [
                          'Restantes',
                          String(db.items.filter((x) => x.group === view.group && !x.paid).length),
                        ],
                      ]
                    : []),
                ].map(([a, b]) => (
                  <div key={a} className="row between">
                    <span>{a}</span>
                    <b>{b}</b>
                  </div>
                ))}
              </div>
              {view.scheduled ? (
                <div className="scheduleNote">
                  <CalendarDays />
                  <span>
                    A baixa é automática no orçamento. Se o Tigre estiver fechado, o saldo será
                    atualizado ao reabrir, com a data agendada.
                  </span>
                </div>
              ) : (
                <button
                  className="primary"
                  onClick={() =>
                    save(
                      {
                        ...db,
                        items: db.items.map((x) =>
                          x.id === view.id ? { ...x, paid: !x.paid } : x,
                        ),
                      },
                      'Situação atualizada',
                    )
                  }
                >
                  <Check />
                  {view.paid
                    ? 'Voltar para pendente'
                    : view.income
                      ? 'Marcar como recebido'
                      : 'Marcar como pago'}
                </button>
              )}
              <div className="row">
                <button className="soft grow" onClick={() => edit({ edit: view })}>
                  <Pencil />
                  Editar
                </button>
                <button className="soft grow danger" onClick={() => remove([view])}>
                  <Trash2 />
                  {view.scheduled ? 'Cancelar agendamento' : 'Excluir'}
                </button>
              </div>
            </div>
          </Dialog>
        )}
        {popup === 'reminder' && (
          <Reminder
            close={close}
            active={reminder}
            save={(time) => {
              try {
                localStorage.setItem('tigre.reminder', time)
              } catch {}
              remind(time)
              say(!time ? 'Lembrete desativado' : 'Lembrete configurado para ' + time)
              close()
            }}
          />
        )}
        {popup === 'daily' && (
          <Dialog title="Fez alguma compra hoje?" close={close}>
            <div className="stack">
              <p>Atualize o orçamento com os gastos do dia.</p>
              <button className="primary" onClick={() => edit()}>
                Registrar compra
              </button>
              <button className="soft" onClick={close}>
                Hoje não
              </button>
            </div>
          </Dialog>
        )}
        {popup === 'calc' && (
          <Dialog title="Como calculamos seu saldo" close={close}>
            <div className="stack">
              <b>{label(m)}</b>
              <div className="facts">
                {[
                  ['Renda mensal', baseIncome(db, m)],
                  ['Receitas extras recebidas', t.extra],
                  ['Despesas pagas', t.spent - t.debt],
                  ['Saldo devedor no mês', t.debt],
                  ['Saldo disponível', t.available],
                  ['Entradas agendadas', t.scheduledIn],
                  ['Saídas agendadas', t.scheduledOut],
                  ['Saldo previsto', t.free],
                ].map(([s, v]) => (
                  <div key={s} className="row between">
                    <span>{s}</span>
                    <b>{fmt(+v)}</b>
                  </div>
                ))}
              </div>
              <p>
                O disponível considera a renda mensal e os extras recebidos. Descontamos os gastos e
                reservamos as contas e parcelas manuais do mês. Os agendamentos só alteram o
                disponível na data escolhida.
              </p>
              <p>
                O previsto soma ao disponível as entradas agendadas e desconta as saídas agendadas.
                O saldo devedor inclui todas as despesas em aberto, inclusive as agendadas. O Tigre
                não movimenta o banco.
              </p>
              <button className="soft" onClick={() => pop('profile')}>
                Editar renda
              </button>
            </div>
          </Dialog>
        )}
        {popup === 'bell' && (
          <Dialog title="Notificações" close={close}>
            <div className="stack">
              <Warning t={cur} fmt={fmt} />
              <h3>Contas atrasadas e próximos 7 dias</h3>
              <div>
                {soon.length ? (
                  soon.map((x) => line(x, 'due'))
                ) : (
                  <small>Nenhuma conta pendente nessa janela.</small>
                )}
              </div>
              <button className="soft" onClick={() => pop('reminder')}>
                <Bell />
                {reminder ? 'Lembrete diário às ' + reminder : 'Configurar lembrete diário'}
              </button>
            </div>
          </Dialog>
        )}
        {popup === 'install' && desktop && (
          <Dialog title={'Tigre Financeiro ' + version} close={close}>
            <div className="stack">
              <p>
                Aplicativo local para Windows de 64 bits. A interface usa o Microsoft Edge WebView2.
                Abra o programa pelo próprio executável.
              </p>
              <p>
                As finanças ficam na pasta local do usuário, protegidas pelo Windows. Antes de
                trocar de conta, formatar ou trocar de computador, salve uma cópia com senha.
              </p>
              <button className="primary" onClick={() => pop('copies')}>
                Backup e recuperação
              </button>
            </div>
          </Dialog>
        )}
        {popup === 'install' && android && (
          <Dialog title="Tigre Financeiro · Android Beta" close={close}>
            <p>
              Os dados locais são apagados ao desinstalar. Exporte um backup antes de trocar de
              versão.
            </p>
          </Dialog>
        )}
        {popup === 'install' && !desktop && !android && (
          <Dialog title="Instalar o Tigre" close={close}>
            <div className="stack">
              <p>
                <b>Android</b> · Abra o menu do Chrome e escolha “Adicionar à tela inicial” ou
                “Instalar aplicativo”.
              </p>
              <p>
                <b>iPhone ou iPad</b> · No Safari, use Compartilhar e “Adicionar à Tela de Início”.
              </p>
              <p>
                <b>Computador</b> · Use a opção de instalar este site como aplicativo no menu do
                Chrome ou Edge, se disponível.
              </p>
              <small>
                Os dados ficam neste navegador. Use o backup para transferi-los para o aplicativo do
                Windows.
              </small>
            </div>
          </Dialog>
        )}
        {popup === 'help' && (
          <Dialog title="Como usar o Tigre" close={close}>
            <div className="stack">
              <p>
                {demo
                  ? 'Você está vendo uma demonstração. Os exemplos e as alterações de teste desaparecem ao iniciar seu perfil. Informe sua renda real em “Criar perfil local”.'
                  : 'Seus lançamentos ficam salvos neste dispositivo. Transfira uma cópia com senha para acessar os dados em outro aparelho.'}
              </p>
              <p>
                Em Relatório mensal você pode revisar os gastos e salvar o extrato em PDF. Em
                Planejamento, ajuste limites, crie uma meta e simule parcelas.
              </p>
              <p>
                Digite um gasto na página inicial ou em Assistente Tigre. Para excluir, digite
                “apagar último lançamento”. Você também pode abrir um lançamento para editar,
                excluir ou marcar como pago.
              </p>
              <p>
                Para agendar, escolha Novo lançamento, Lançamento futuro e depois Entrada ou Saída.
                Pelo chat, digite “Agende uma saída de 150 para amanhã”. Na Agenda futura, toque no
                item para editar a data ou cancelar. O Tigre usa a data local e atualiza o orçamento
                ao reabrir se estiver fechado. Nenhum pagamento ou Pix é enviado.
              </p>
              <p>
                Para pagamentos mensais, escolha Parcelamento e informe a data do primeiro
                vencimento. Registre a compra ou a fatura que a inclui uma única vez para não contar
                o mesmo gasto duas vezes.
              </p>
              <button className="soft" onClick={() => pop('install')}>
                {desktop || android ? 'Sobre o aplicativo' : 'Instalar no celular ou computador'}
              </button>
              <button className="primary" onClick={jumpProfile}>
                {profileAction}
              </button>
            </div>
          </Dialog>
        )}
        {busy && !popup && <div className="busy">Salvando…</div>}
        {flash && (
          <div className="toast" role="status" onClick={() => say('')}>
            {flash}
          </div>
        )}
      </div>
    </Saving.Provider>
  )
}
