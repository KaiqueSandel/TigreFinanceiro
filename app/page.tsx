'use client'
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
  LogOut,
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
const nav = [
  { name: 'Visão geral', icon: LayoutDashboard },
  { name: 'Lançamentos', icon: ReceiptText },
  { name: 'Contas e parcelas', icon: WalletCards },
  { name: 'Agenda futura', icon: CalendarDays },
  { name: 'Assistente Tigre', icon: Sparkles },
  { name: 'Investimentos', icon: TrendingUp },
  { name: 'Configurações', icon: Settings },
]
type Tab = 0 | 1 | 2 | 3 | 4 | 5 | 6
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
  | null
const defaultQuery = { key: '', cat: '', status: '' }
type Save = (v: Ledger, note: string, after?: () => void) => void
export default function App() {
  const [now, updateNow] = useState('')
  const previousDay = useRef('')
  const [data, set] = useState<Ledger | null>(null)
  const [demo, setDemo] = useState(true)
  const [auth, setAuth] = useState(false)
  const [rev, setRev] = useState(0)
  const [error, setError] = useState('')
  const [saveError, saveProblem] = useState('')
  const [busy, block] = useState(false)
  const [tab, go] = useState<Tab>(0)
  const [m, setM] = useState('')
  const [reportNotice, reportOffer] = useState(false)
  useEffect(() => {
    if (!demo && auth && localStorage.getItem('tigre.mp.notify') === 'yes') {
      fetch('/api/mercadopago', { cache: 'no-store' })
        .then(async (r) => {
          if (!r.ok) return
          const answer = (await r.json()) as { reports?: { id: string }[] }
          if (
            answer.reports?.length &&
            answer.reports[0].id !== localStorage.getItem('tigre.mp.reviewed')
          )
            reportOffer(true)
        })
        .catch(() => {})
    }
  }, [demo, auth])
  const [hidden, hide] = useState(false)
  const [mobile, drawer] = useState(false)
  const [popup, pop] = useState<Popup>(null)
  const [entry, setEntry] = useState<EntryParams>({})
  const [view, setView] = useState<Item | null>(null)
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
    updateNow(d)
    setM(month(d))
    try {
      remind(localStorage.getItem('tigre.reminder') || '')
      hide(localStorage.getItem('tigre.hidden') === '1')
    } catch {}
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
    let ok = true
    fetch('/api/ledger', { cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw Error()
        return r.json() as Promise<{ signedIn: boolean; rev?: number; data?: Ledger }>
      })
      .then((x) => {
        if (!ok) return
        setAuth(x.signedIn)
        setRev(x.rev || 0)
        setDemo(!x.data)
        set(x.data || sample(d))
        if (new URLSearchParams(location.search).get('registrar')) pop('entry')
      })
      .catch(() => {
        if (ok) setError('Não foi possível carregar seus dados. Verifique a conexão e tente novamente.')
      })
    return () => {
      ok = false
    }
  }, [])
  useDaily(
    reminder,
    (day) => {
      const prev = previousDay.current
      if (prev && month(prev) !== month(day)) setM((old) => (old === month(prev) ? month(day) : old))
      previousDay.current = day
      updateNow(day)
    },
    () => {
      setDaily(true)
      read(false)
    },
  )
  useEffect(() => {
    saveProblem('')
  }, [popup])
  useEffect(() => {
    if (!flash) return
    const id = setTimeout(() => say(''), 4400)
    return () => clearTimeout(id)
  }, [flash])
  useEffect(() => {
    if (!daily || popup || !data || busy) return
    pop('daily')
    setDaily(false)
  }, [daily, popup, data, busy])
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
  const db = data
  const t = totals(db, m)
  const cur = totals(db, month(now))
  const pending = db.items.filter((x) => !x.paid && !x.income).sort(asc)
  const upcoming = pending.filter((x) => x.day >= now)
  const past = pending.filter((x) => x.day < now)
  const soon = pending.filter((x) => x.day <= days(now, 7))
  const close = () => {
    if (!locked.current) pop(null)
  }
  const fmt = (n: number) => (hidden ? 'R$ ••••' : cash(n))
  const save: Save = async (next, note, after) => {
    if (locked.current) return
    const starting = demo && popup === 'setup'
    locked.current = true
    block(true)
    saveProblem('')
    try {
      if (!demo || starting) {
        const r = await fetch('/api/ledger', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Tigre': '1' },
          body: JSON.stringify({ rev, data: next }),
        })
        if (!r.ok)
          throw Error(
            r.status === 409
              ? 'Dados alterados em outro dispositivo. Recarregue a página antes de tentar novamente.'
              : r.status === 413
                ? 'Limite de dados atingido. Exporte uma cópia do histórico.'
                : r.status === 401
                  ? 'Sessão expirada. Entre novamente.'
                  : 'Não foi possível salvar. Confira os valores e sua conexão.',
          )
        const result = (await r.json()) as { rev: number }
        if (!result.rev) throw Error('Recarregue a página para confirmar o salvamento.')
        setRev(result.rev)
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
      const why = (e as Error).message || 'Falha de conexão. Tente novamente.'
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
    setView(x)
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
  function update(xs: Item[]) {
    const was = entry.edit
    const next = was ? db.items.map((x) => (x.id === was.id ? xs[0] : x)) : [...xs, ...db.items]
    const focus = xs.find((x) => !x.paid && x.day >= now) || xs[0]
    save(
      { ...db, items: next },
      was
        ? 'Lançamento atualizado'
        : xs.length > 1
          ? xs.length + ' parcelas cadastradas'
          : 'Lançamento salvo',
      () => {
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
        label(m) + ' · Despesas de ' + fmt(t.spent) + ' e saldo previsto de ' + fmt(t.free) + '.',
      )
    if (/\b(parcelas?|vezes)\b|\d+\s*x\b/i.test(s)) {
      edit({ bill: true })
      return answer('Informe a data da compra e confira os vencimentos no formulário.')
    }
    const result = parseLine(s, now)
    if (!result)
      return answer(
        'Informe valor e local, como “Gastei 45,90 no supermercado”. Envie um lançamento por vez.',
      )
    if (result.income && /sal[aá]rio/i.test(result.name)) {
      edit({ draft: result })
      return answer('Confira se essa entrada já está na renda mensal.')
    }
    const x = { ...result, id: crypto.randomUUID() }
    const note = x.name + ' · ' + fmt(x.cents) + ' · ' + x.category
    save({ ...db, items: [x, ...db.items] }, 'Registrado · ' + note, () => {
      setM(month(x.day))
      msg((prev) => [...prev, { question: s, answer: 'Registrado em ' + dateBR(x.day) + ' · ' + note }])
    })
  }
  function toggle() {
    hide(!hidden)
    try {
      localStorage.setItem('tigre.hidden', hidden ? '0' : '1')
    } catch {}
  }
  function exportData() {
    const escape = (s: string) => '"' + (/^[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
    const rows = db.items.map((x) =>
      [
        dateBR(x.day),
        escape(x.name),
        (((x.income ? 1 : -1) * x.cents) / 100).toFixed(2).replace('.', ','),
        escape(x.category),
        escape(x.type),
        x.paid ? (x.income ? 'Recebido' : 'Pago') : 'Pendente',
        x.count ? x.index + '/' + x.count : '',
        x.bought ? dateBR(x.bought) : '',
      ].join(';'),
    )
    download(
      '\uFEFFData;Descrição;Valor;Categoria;Tipo;Situação;Parcela;Compra\r\n' + rows.join('\r\n'),
      'Tigre-lancamentos.csv',
      'text/csv;charset=utf-8',
    )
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
  const hasMonth = [0, 1, 5].includes(tab)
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
        {mobile && <button className="shade" aria-label="Fechar menu" onClick={() => drawer(false)} />}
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
            {links.slice(4, 6)}
          </nav>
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
            {notices}
            <button
              className="primary add"
              aria-label={tab === 2 ? 'Nova conta' : 'Novo lançamento'}
              onClick={() => edit(tab === 2 ? { bill: true } : {})}
            >
              <Plus />
              <span>{tab === 2 ? 'Nova conta' : 'Novo lançamento'}</span>
            </button>
          </header>
          <div className="mobile mobileSub">
            {hasMonth && picker}
            {demo && (
              <button className="textbtn" onClick={jumpProfile}>
                <span className="demoMob">Exemplo</span> Usar meus dados
              </button>
            )}
          </div>
          {tab === 0 && (
            <div className="overview">
              <div className="columns top">
                <Balance t={t} fmt={fmt} hidden={hidden} toggle={toggle} explain={() => pop('calc')} />
                <Health t={t} fmt={fmt} explain={() => pop('calc')} />
              </div>
              <Warning t={t} fmt={fmt} />
              {past.length > 0 && (
                <button className="alert red row" onClick={() => navigate(2)}>
                  <Clock3 />
                  <span>
                    Há {past.length} {past.length === 1 ? 'conta vencida' : 'contas vencidas'} no valor
                    de {fmt(sum(past))}. Revisar agora
                  </span>
                </button>
              )}
              {reportNotice && (
                <button
                  className="soft"
                  onClick={() => {
                    pop('import')
                    reportOffer(false)
                  }}
                >
                  <Landmark />
                  Novo relatório do Mercado Pago disponível para revisar
                </button>
              )}
              <Quick submit={send} />
              <div className="columns charts">
                <Categories t={t} fmt={fmt} choose={choose} />
                <section className="card panel upcoming">
                  {heading('Próximas contas', 'Ver todas', () => navigate(3))}
                  {upcoming.length ? (
                    upcoming.slice(0, 4).map((x) => line(x, 'due'))
                  ) : (
                    <Empty title="Nenhuma conta a vencer" body="As contas futuras aparecerão aqui." />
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
                    {['Despesas', 'Receitas', 'Pendentes', 'Pagos'].map((c) => (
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
                  <h2>Vencimentos a partir de hoje</h2>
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
                <small>
                  {dated.length} pendentes · {fmt(sum(dated.filter((x) => !x.income)))} a pagar
                </small>
                {dated.length ? (
                  Array.from(new Set(dated.slice(0, limit).map((x) => month(x.day)))).map((k) => (
                    <div className="period" key={k}>
                      <div className="row between">
                        <b>{label(k)}</b>
                        <span>{fmt(sum(dated.filter((x) => x.day.startsWith(k) && !x.income)))}</span>
                      </div>
                      {dated
                        .slice(0, limit)
                        .filter((x) => x.day.startsWith(k))
                        .map((x) => line(x))}
                    </div>
                  ))
                ) : (
                  <Empty title="Nenhum vencimento futuro" />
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
                Registre uma compra ou uma entrada extra, consulte o saldo ou peça para excluir um
                lançamento. Use uma mensagem por vez.
              </p>
              <div
                className="conversation"
                ref={(node) => {
                  if (node) node.scrollTop = node.scrollHeight
                }}
              >
                <div className="bubble">
                  Experimente “Gastei R$ 45,90 no supermercado” ou “Recebi 200 de freela ontem”. Para
                  uma data específica, use dia/mês/ano.
                </div>
                {messages.map((a, i) => (
                  <div key={i}>
                    <div className="bubble mine">{a.question}</div>
                    <div className="bubble">{a.answer}</div>
                  </div>
                ))}
              </div>
              <div className="row wrap">
                {['Quanto gastei?', 'Qual meu saldo?', 'Apagar último lançamento'].map((s) => (
                  <button className="soft chip" key={s} onClick={() => send(s)}>
                    {s}
                  </button>
                ))}
              </div>
              <Quick submit={send} full />
              <small>
                O assistente reconhece comandos em português. A conversa termina ao recarregar a página.
              </small>
            </section>
          )}
          {tab === 5 && <Learn t={t} m={m} fmt={fmt} />}
          {tab === 6 && (
            <div className="stack gap">
              <section className="card panel stack">
                <h2>Meu perfil</h2>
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
                    s: 'Importar CSV e consultar guia de integração',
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
                    n: 'Instalar aplicativo',
                    s: 'Acesso pelo celular ou computador',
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
              {auth && (
                <a className="textbtn" href="/signout-with-chatgpt?return_to=%2F" target="_top">
                  <LogOut />
                  Sair da conta
                </a>
              )}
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
            auth={auth || popup === 'profile'}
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
                  <small>{view.type}</small>
                </span>
                <strong>{cash(view.cents)}</strong>
              </div>
              <div className="facts">
                {[
                  ['Categoria', view.category],
                  ['Data', dateBR(view.day)],
                  [
                    'Situação',
                    view.paid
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
              <button
                className="primary"
                onClick={() =>
                  save(
                    {
                      ...db,
                      items: db.items.map((x) => (x.id === view.id ? { ...x, paid: !x.paid } : x)),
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
              <div className="row">
                <button className="soft grow" onClick={() => edit({ edit: view })}>
                  <Pencil />
                  Editar
                </button>
                <button className="soft grow danger" onClick={() => remove([view])}>
                  <Trash2 />
                  Excluir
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
                  ['Saldo disponível', t.free],
                ].map(([s, v]) => (
                  <div key={s} className="row between">
                    <span>{s}</span>
                    <b>{fmt(+v)}</b>
                  </div>
                ))}
              </div>
              <p>
                O saldo disponível é a renda fixa mais as receitas extras recebidas, menos todas as
                despesas do mês de vencimento, pagas ou pendentes. É uma previsão do orçamento. O saldo
                bancário pode ser diferente.
              </p>
              <p>
                O saldo devedor soma os compromissos em aberto do mês selecionado. Veja os demais em
                Contas e parcelas. A partir de 70% da renda há um aviso. Com 80%, você atinge o limite
                seguro.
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
        {popup === 'install' && (
          <Dialog title="Instalar o Tigre" close={close}>
            <div className="stack">
              <p>
                <b>Android</b> · Abra o menu do Chrome e escolha “Adicionar à tela inicial” ou “Instalar
                aplicativo”.
              </p>
              <p>
                <b>iPhone ou iPad</b> · No Safari, use Compartilhar e “Adicionar à Tela de Início”.
              </p>
              <p>
                <b>Computador</b> · Use a opção de instalar este site como aplicativo no menu do Chrome
                ou Edge, se disponível.
              </p>
              <small>
                É preciso estar online e entrar com a mesma conta para acessar os dados salvos.
              </small>
            </div>
          </Dialog>
        )}
        {popup === 'help' && (
          <Dialog title="Como usar o Tigre" close={close}>
            <div className="stack">
              <p>
                {demo
                  ? 'Você está vendo uma demonstração. Os exemplos e as alterações de teste desaparecem ao iniciar seu perfil. Informe sua renda real em “Usar meus dados”.'
                  : 'Os lançamentos ficam vinculados à sua conta. Entre com a mesma conta no celular e no computador e atualize a página para ver as alterações.'}
              </p>
              <p>
                O acesso privado é pelo ChatGPT. Na tela de login, use “Continuar com o Google” quando
                essa opção estiver disponível para a sua conta.
              </p>
              <p>
                Digite um gasto na página inicial ou em Assistente Tigre. Para excluir, digite “apagar
                último lançamento”. Você também pode abrir um lançamento para editar, excluir ou marcar
                como pago.
              </p>
              <p>
                Para pagamentos mensais, escolha Parcelamento e informe a data do primeiro vencimento.
                Registre a compra ou a fatura que a inclui uma única vez para não contar o mesmo gasto
                duas vezes.
              </p>
              <button className="soft" onClick={() => pop('install')}>
                Instalar no celular ou computador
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
