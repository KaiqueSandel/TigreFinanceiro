'use client'
import { useState } from 'react'
import {
  ChartNoAxesCombined,
  ChartPie,
  ChevronRight,
  FileDown,
  FolderOpen,
  HardDrive,
  LockKeyhole,
  Plus,
  RotateCcw,
  Target,
  TriangleAlert,
  Upload,
  X,
} from 'lucide-react'
import {
  type Item,
  type Ledger,
  baseIncome,
  cash,
  cents,
  colors,
  dateBR,
  label,
  month,
  normalize,
  shift,
  sum,
  validDate,
} from '@/lib/money'
import { analyze, contribution, forecast, percent } from '@/lib/analysis'
import { android, desktop, backup, restore, readLocal, native, validate } from '@/lib/local'
import { Dialog, Empty, Warning, type Money } from './ui'
import { download } from './tools'
import type { EntryParams } from './forms'
type Common = { db: Ledger; m: string; now: string; fmt: Money }
type Save = (data: Ledger, note: string) => void
export function Report({
  db,
  m,
  now,
  fmt,
  demo,
  show,
  plan,
  unhide,
  hidden,
}: Common & {
  demo: boolean
  show: (i: Item) => void
  plan: () => void
  unhide: () => void
  hidden: boolean
}) {
  const { t, cats, stores, limits, trend, warnings, flagged, late, comparison, pct } = analyze(
    db,
    m,
    now,
  )
  const [busy, setBusy] = useState(false),
    [err, error] = useState('')
  const max = Math.max(1, ...trend.map((v) => v.spent))
  async function file() {
    setBusy(true)
    error('')
    try {
      const { reportPDF } = await import('@/lib/report')
      const bytes = await reportPDF(db, m, now, demo)
      await download(
        new Uint8Array(bytes),
        'Tigre-' + m + (demo ? '-exemplo' : '') + '.pdf',
        'application/pdf',
      )
    } catch (e) {
      error(desktop ? (e as Error).message : 'Não foi possível gerar o PDF. Tente novamente.')
    } finally {
      setBusy(false)
    }
  }
  const biggest = cats[0]
  return (
    <div className="stack gap reportPage">
      <section className="card panel stack introReport">
        <div className="row between wrap">
          <div>
            <small>{demo ? 'DADOS DE EXEMPLO' : 'RELATÓRIO MENSAL'}</small>
            <h2>{label(m)}</h2>
          </div>
          {hidden ? (
            <button className="primary" onClick={unhide}>
              Mostrar valores
            </button>
          ) : (
            <button className="primary" disabled={busy} onClick={file}>
              <FileDown />
              {busy ? 'Gerando…' : 'Baixar PDF'}
            </button>
          )}
        </div>
        {err && <small className="red">{err}</small>}
        <div className="statTiles">
          {[
            ['Renda total', t.income],
            ['Despesas', t.spent],
            ['Saldo previsto', t.free],
          ].map(([s, n]) => (
            <div key={s}>
              <small>{s}</small>
              <strong className={+n < 0 ? 'red' : ''}>{fmt(+n)}</strong>
            </div>
          ))}
        </div>
        <p>
          {(t.scheduledIn > 0 || t.scheduledOut > 0) && (
            <span>
              Disponível no mês <b>{fmt(t.available)}</b>. A previsão inclui {fmt(t.scheduledIn)} em
              entradas e {fmt(t.scheduledOut)} em saídas agendadas.{' '}
            </span>
          )}
          {biggest ? (
            <>
              <b>{biggest.name}</b> concentrou {percent(pct(biggest.amount))} das despesas. O maior
              total por descrição foi <b>{stores[0].name}</b>, com {fmt(stores[0].amount)} em{' '}
              {stores[0].n} {stores[0].n === 1 ? 'lançamento' : 'lançamentos'}.
            </>
          ) : (
            'Nenhuma despesa lançada neste mês.'
          )}{' '}
          {comparison === null
            ? 'Sem despesas no mês anterior para comparar.'
            : comparison === 0
              ? 'Mesmo valor do mês anterior.'
              : 'As despesas registradas ' +
                (comparison < 0 ? 'diminuíram ' : 'aumentaram ') +
                percent(Math.abs(comparison)) +
                ' em relação ao mês anterior.'}
        </p>
      </section>
      <Warning t={t} fmt={fmt} />
      <div className="half">
        <section className="card panel stack">
          <h2 className="row">
            <ChartPie className="purple" />
            Por categoria
          </h2>
          {cats.length ? (
            cats.map((c) => (
              <div key={c.name}>
                <div className="row between numberRow">
                  <span>
                    {c.name} · {percent(pct(c.amount))}
                  </span>
                  <b>{fmt(c.amount)}</b>
                </div>
                <Meter part={pct(c.amount)} color={colors[c.name]} />
              </div>
            ))
          ) : (
            <Empty title="Sem despesas" />
          )}
        </section>
        <section className="card panel stack">
          <h2>Maiores gastos por descrição</h2>
          {stores.length ? (
            stores.slice(0, 5).map((s, i) => (
              <div key={s.name} className="row rank">
                <i>{i + 1}</i>
                <span className="grow">
                  {s.name}
                  <small>{s.n}× no mês</small>
                </span>
                <b>{fmt(s.amount)}</b>
              </div>
            ))
          ) : (
            <Empty title="Sem compras no mês" />
          )}
          <small>Compras com a mesma descrição são somadas.</small>
        </section>
      </div>
      <section className="card panel stack">
        <div className="row between wrap">
          <h2 className="row">
            <TriangleAlert className="amber" />
            Gastos para revisar
          </h2>
          <b>{fmt(flagged)}</b>
        </div>
        {warnings.map((w) => (
          <details className="box" key={w.name} open={w === warnings[0]}>
            <summary>
              <span className="grow">
                {w.name} · {w.items.length}×
              </span>
              <b>{fmt(w.amount)}</b>
              <ChevronRight />
            </summary>
            <p>{w.tip}</p>
            {w.items.map((i) => (
              <button key={i.id} className="row between reviewLink" onClick={() => show(i)}>
                <span>
                  {dateBR(i.day)} · {i.name}
                </span>
                <b>{fmt(i.cents)}</b>
              </button>
            ))}
          </details>
        ))}
        {!warnings.length && <p>Não há gastos com os termos monitorados neste mês.</p>}
        <small>
          O Tigre procura jogos e skins, apostas, juros, delivery, assinaturas e termos escolhidos
          por você. Cada despesa entra uma vez na soma. Confira a descrição antes de decidir se faz
          sentido reduzir.
        </small>
        <button className="textbtn" onClick={plan}>
          Configurar alertas e limites
        </button>
      </section>
      <div className="half">
        <section className="card panel stack">
          <h2 className="row">
            <ChartNoAxesCombined className="purple" />
            Despesas em seis meses
          </h2>
          {trend.map((v) => (
            <div className="row trend" key={v.key}>
              <span>
                {label(v.key).slice(0, 3)} {v.key.slice(2, 4)}
              </span>
              <div className="grow">
                <Meter part={(v.spent / max) * 100} color={v.key === m ? '#bf84ff' : '#7751bd'} />
              </div>
              <b>{v.spent ? fmt(v.spent) : '—'}</b>
            </div>
          ))}
          <small>Inclui contas pagas e pendentes de cada mês, inclusive meses incompletos.</small>
        </section>
        <section className="card panel stack">
          <h2>Fechamento do orçamento</h2>
          {(
            [
              ['Despesas pagas', t.spent - t.debt],
              ['Em aberto', t.debt],
              ['Vencidas dentro das abertas', sum(late)],
              ['Margem até 80%', t.limit - t.spent],
            ] as const
          ).map(([s, n]) => (
            <div className="row between numberRow" key={s}>
              <span>{s}</span>
              <b className={n < 0 ? 'red' : ''}>{fmt(n)}</b>
            </div>
          ))}
          {limits.map((l) => (
            <small key={l.name}>
              {l.name} · {percent(l.ratio)} do teto de {fmt(l.cap)}
            </small>
          ))}
          <small>O PDF inclui o extrato detalhado do mês. Guarde-o em local privado.</small>
        </section>
      </div>
    </div>
  )
}
function Meter({ part, color }: { part: number; color: string }) {
  return (
    <div className="meterBar">
      <i style={{ width: Math.min(100, Math.max(0, part)) + '%', background: color }} />
    </div>
  )
}
export function Plan({
  db,
  m,
  now,
  fmt,
  save,
  edit,
}: Common & { save: Save; edit: (params: EntryParams) => void }) {
  const { limits } = analyze(db, m, now)
  const [cat, category] = useState('Alimentação'),
    [cap, amount] = useState(''),
    [word, keyword] = useState('')
  const [goal, goalSet] = useState(db.goal?.name || '')
  const [target, targetSet] = useState(
    db.goal ? (db.goal.target / 100).toFixed(2).replace('.', ',') : '',
  )
  const [saved, savedSet] = useState(
    db.goal ? (db.goal.saved / 100).toFixed(2).replace('.', ',') : '0',
  )
  const [end, dateSet] = useState(db.goal?.end || month(shift(now, 11)))
  const [price, cost] = useState(''),
    [n, count] = useState('6'),
    [date, due] = useState(shift(now, 1))
  const [invalid, setInvalid] = useState('')
  const rows =
    validDate(date) &&
    date >= now &&
    Number.isInteger(+n) &&
    +n >= 2 &&
    +n <= 600 &&
    cents(price) >= +n &&
    validDate(shift(date, +n - 1))
      ? forecast(db, date, +n, cents(price))
      : []
  const over = rows.filter((r) => r.headroom < 0).length
  function applyCaps(values: Record<string, number>) {
    save({ ...db, limits: { ...db.limits, [m]: values } }, 'Limites atualizados')
  }
  const prev = db.limits?.[month(shift(m, -1))]
  const watch = db.watch || []
  return (
    <div className="stack gap">
      <div className="half">
        <section className="card panel stack">
          <h2>Limites de {label(m).toLowerCase()}</h2>
          <small>
            O painel avisa a partir de 80% de cada teto. Escolha uma categoria existente para
            alterar o limite.
          </small>
          {limits.map((l) => (
            <div key={l.name}>
              <div className="row between numberRow">
                <b>{l.name}</b>
                <span className={l.ratio >= 100 ? 'red' : ''}>
                  {fmt(l.used)} / {fmt(l.cap)}
                </span>
                <button
                  aria-label={'Remover limite de ' + l.name}
                  className="icon"
                  onClick={() => {
                    const caps = { ...db.limits?.[m] }
                    delete caps[l.name]
                    applyCaps(caps)
                  }}
                >
                  <X />
                </button>
              </div>
              <Meter part={l.ratio} color={l.ratio >= 100 ? '#ff718c' : colors[l.name]} />
            </div>
          ))}
          <div className="fields">
            <label>
              Categoria
              <select value={cat} onChange={(e) => category(e.target.value)}>
                {Object.keys(colors)
                  .filter((k) => k !== 'Receitas')
                  .map((k) => (
                    <option key={k}>{k}</option>
                  ))}
              </select>
            </label>
            <label>
              Teto mensal (R$)
              <input
                value={cap}
                inputMode="decimal"
                placeholder="0,00"
                onChange={(e) => amount(e.target.value)}
              />
            </label>
          </div>
          <button
            className="soft"
            disabled={!cents(cap)}
            onClick={() => {
              applyCaps({ ...db.limits?.[m], [cat]: cents(cap) })
              amount('')
            }}
          >
            <Plus />
            Salvar limite
          </button>
          {prev && Object.keys(prev).length > 0 && (
            <button className="textbtn" onClick={() => applyCaps({ ...prev, ...db.limits?.[m] })}>
              Trazer limites ausentes do mês anterior
            </button>
          )}
        </section>
        <section className="card panel stack">
          <h2 className="row">
            <Target className="purple" />
            Meta de economia
          </h2>
          {db.goal && (
            <div className="box">
              <div className="row between">
                <b>{db.goal.name}</b>
                <b>{percent((db.goal.saved * 100) / db.goal.target)}</b>
              </div>
              <Meter part={(db.goal.saved * 100) / db.goal.target} color="#4fdbaf" />
              <p>
                {db.goal.saved >= db.goal.target
                  ? 'Meta atingida!'
                  : db.goal.end < month(now)
                    ? 'Prazo encerrado. Revise sua meta.'
                    : 'Para chegar lá, faltam ' +
                      fmt(contribution(db.goal, now)) +
                      ' por mês, contando este mês.'}
              </p>
            </div>
          )}
          <label>
            Objetivo
            <input
              value={goal}
              placeholder="Ex. Reserva de emergência"
              maxLength={64}
              onChange={(e) => goalSet(e.target.value)}
            />
          </label>
          <div className="fields">
            <label>
              Meta (R$)
              <input
                value={target}
                placeholder="0,00"
                inputMode="decimal"
                onChange={(e) => targetSet(e.target.value)}
              />
            </label>
            <label>
              Já guardei (R$)
              <input value={saved} inputMode="decimal" onChange={(e) => savedSet(e.target.value)} />
            </label>
          </div>
          <label>
            Prazo
            <input
              type="month"
              value={end}
              min={month(now)}
              onChange={(e) => dateSet(e.target.value)}
            />
          </label>
          <small>
            A meta vale para todos os meses. Atualize o que guardou manualmente. Não há débito
            automático.
          </small>
          <button
            className="primary"
            onClick={() => {
              if (
                !goal.trim() ||
                !cents(target) ||
                (!cents(saved) && !/^0([.,]0{1,2})?$/.test(saved)) ||
                !validDate(end + '-01') ||
                end < month(now)
              )
                return setInvalid('Confira os valores e informe um prazo a partir deste mês.')
              setInvalid('')
              save(
                {
                  ...db,
                  goal: { name: goal.trim(), target: cents(target), saved: cents(saved), end },
                },
                'Meta salva',
              )
            }}
          >
            Salvar meta
          </button>
          {db.goal && (
            <button
              className="textbtn"
              onClick={() => {
                save({ ...db, goal: undefined }, 'Meta removida')
                goalSet('')
                targetSet('')
                savedSet('0')
              }}
            >
              Remover meta
            </button>
          )}
          {invalid && <small className="red">{invalid}</small>}
        </section>
      </div>
      <section className="card panel stack">
        <h2>Essa parcela cabe no orçamento?</h2>
        <p>
          Simule a compra pelo total com juros. A previsão considera a renda e as despesas
          cadastradas em cada mês.
        </p>
        <div className="statTiles">
          <label>
            Valor total (R$)
            <input
              inputMode="decimal"
              placeholder="0,00"
              value={price}
              onChange={(e) => cost(e.target.value)}
            />
          </label>
          <label>
            Parcelas
            <input
              type="number"
              min="2"
              max="600"
              value={n}
              onChange={(e) => count(e.target.value)}
            />
          </label>
          <label>
            Primeiro vencimento
            <input type="date" min={now} value={date} onChange={(e) => due(e.target.value)} />
          </label>
        </div>
        {price && !rows.length && (
          <small className="amber">
            Confira o preço, a data e a quantidade de parcelas (2 a 600).
          </small>
        )}
        {rows.length > 0 && (
          <>
            <div className={'note ' + (over ? 'amber' : 'green')}>
              {over
                ? over + ' de ' + n + ' meses acima do limite seguro.'
                : 'Nenhum mês acima de 80% com os lançamentos atuais.'}
            </div>
            <div className="scrollList">
              {rows.map((r) => (
                <div key={r.day} className="row between wrap flowLine">
                  <span>
                    {dateBR(r.day)} · {fmt(r.cents)}
                  </span>
                  <b className={r.headroom < 0 ? 'red' : ''}>{percent(r.percent)} da renda</b>
                  <span>Saldo {fmt(r.free)}</span>
                </div>
              ))}
            </div>
            <button
              className="primary fit"
              onClick={() => edit({ bill: true, sim: { count: +n, price: cents(price), date } })}
            >
              Usar na nova compra
            </button>
          </>
        )}
      </section>
      <section className="card panel stack">
        <h2>Minha lista de atenção</h2>
        <p>
          Adicione palavras para sinalizar despesas no relatório, como “cafeteria” ou
          “colecionáveis”.
        </p>
        <div className="row wrap">
          {watch.map((w) => (
            <button
              className="soft chip"
              key={w}
              onClick={() => save({ ...db, watch: watch.filter((q) => q !== w) }, 'Termo removido')}
            >
              {w}
              <X />
            </button>
          ))}
        </div>
        <div className="row">
          <input
            aria-label="Novo termo de atenção"
            placeholder="Palavra ou expressão"
            value={word}
            maxLength={50}
            onChange={(e) => keyword(e.target.value)}
          />
          <button
            className="soft"
            disabled={
              word.trim().length < 2 ||
              watch.length >= 30 ||
              watch.some((w) => normalize(w) === normalize(word))
            }
            onClick={() => {
              save({ ...db, watch: [...watch, word.trim()] }, 'Alerta salvo')
              keyword('')
            }}
          >
            Adicionar
          </button>
        </div>
      </section>
    </div>
  )
}
export function Copies({
  data,
  demo,
  now,
  commit,
  close,
}: {
  data: Ledger
  demo: boolean
  now: string
  commit: (d: Ledger) => void
  close: () => void
}) {
  const [password, pass] = useState(''),
    [confirm, confirmPass] = useState('')
  const [file, choose] = useState<File | null>(null)
  const [error, warn] = useState(''),
    [busy, block] = useState(false),
    [load, preview] = useState<Ledger | null>(null)
  const [mode, change] = useState(demo ? 'restore' : 'export')
  const [info, note] = useState('')
  async function run(fn: () => Promise<void>) {
    if (busy) return
    block(true)
    warn('')
    note('')
    try {
      await fn()
    } catch (e) {
      warn((e as Error).message)
    } finally {
      block(false)
    }
  }
  return (
    <Dialog title="Backup e recuperação" close={close}>
      <div className="stack">
        {load ? (
          <>
            <div className="note">
              <b>{load.name}</b>
              <p>
                {load.items.length} lançamentos · Renda atual de{' '}
                {cash(baseIncome(load, month(now)))}
              </p>
            </div>
            <p>
              {demo
                ? 'O perfil restaurado substituirá os dados de exemplo.'
                : 'Ao confirmar, a sincronização será desconectada e os dados deste perfil serão substituídos. Exporte um backup antes de continuar se quiser manter as duas versões.'}
            </p>
            <div className="row">
              <button className="soft grow" onClick={() => preview(null)}>
                Voltar
              </button>
              <button className="primary grow" onClick={() => commit(load)}>
                Confirmar restauração
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="segments">
              {[
                ['export', 'Criar cópia'],
                ['restore', 'Restaurar'],
                ['recover', 'Recuperar'],
              ].map(([k, s]) => (
                <button
                  disabled={busy}
                  className={mode === k ? 'chosen' : ''}
                  key={k}
                  onClick={() => {
                    change(k)
                    warn('')
                    note('')
                    pass('')
                    confirmPass('')
                    choose(null)
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
            {mode === 'recover' ? (
              <>
                <p>
                  Uma cópia automática guarda o orçamento anterior à última alteração confirmada
                  neste aparelho.
                </p>
                <button
                  className="soft"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      const r = await readLocal(true)
                      if (!r) throw Error('Ainda não há uma versão anterior.')
                      preview(r.data)
                    })
                  }
                >
                  <RotateCcw />
                  Conferir versão anterior
                </button>
                {!desktop && !android && (
                  <>
                    <p>
                      Usava o Tigre antes desta atualização? Você pode consultar o orçamento antigo
                      da sua conta e copiá-lo para este navegador.
                    </p>
                    <button
                      className="soft"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          const res = await fetch('/api/ledger', {
                            headers: { 'X-Tigre-Migrate': '1' },
                            cache: 'no-store',
                          })
                          if (!res.ok) throw Error('Não foi possível consultar a versão anterior.')
                          const previous = (await res.json()) as { data?: Ledger }
                          if (!previous.data) throw Error('Não há orçamento anterior nesta conta.')
                          preview(validate(previous.data))
                        })
                      }
                    >
                      <HardDrive />
                      Buscar dados da versão 1
                    </button>
                  </>
                )}
                {desktop && (
                  <p>
                    Para migrar da versão 1, abra o site original no navegador, use “Buscar dados da
                    versão 1”, salve um backup e restaure o arquivo neste aplicativo.
                  </p>
                )}
              </>
            ) : mode === 'export' && demo ? (
              <p>Crie o seu perfil para exportar uma cópia dos seus dados.</p>
            ) : (
              <>
                {mode === 'restore' && (
                  <label>
                    Arquivo do Tigre
                    <input
                      type="file"
                      accept={android ? '*/*' : '.tigre'}
                      onChange={(e) => choose(e.target.files?.[0] || null)}
                    />
                  </label>
                )}
                <label>
                  Senha do backup
                  <input
                    type="password"
                    autoComplete="off"
                    value={password}
                    onChange={(e) => pass(e.target.value)}
                    placeholder="Mínimo de 10 caracteres"
                  />
                </label>
                {mode === 'export' && (
                  <>
                    <label>
                      Repetir senha
                      <input
                        type="password"
                        autoComplete="off"
                        value={confirm}
                        onChange={(e) => confirmPass(e.target.value)}
                      />
                    </label>
                    <small>
                      O arquivo inclui os lançamentos, a renda, os limites, a meta e os termos
                      monitorados. Guarde a senha separadamente. O Tigre não consegue recuperá-la.
                    </small>
                  </>
                )}
                {mode === 'export' ? (
                  <button
                    className="primary"
                    disabled={busy || !password}
                    onClick={() =>
                      run(async () => {
                        if (password !== confirm) throw Error('As senhas não coincidem.')
                        const copy = await backup(data, password)
                        await download(copy, 'Tigre-' + now + '.tigre', 'application/octet-stream')
                        note(
                          'Backup gerado. Confira o arquivo na pasta de downloads ou no destino escolhido.',
                        )
                      })
                    }
                  >
                    <LockKeyhole />
                    Gerar backup com senha
                  </button>
                ) : (
                  <button
                    className="primary"
                    disabled={busy || !file || !password}
                    onClick={() =>
                      run(async () => {
                        if (!file || file.size > 105000000)
                          throw Error('Selecione um arquivo de até 105 MB.')
                        preview(await restore(await file.text(), password))
                      })
                    }
                  >
                    <Upload />
                    Conferir backup
                  </button>
                )}
              </>
            )}
            {desktop && (
              <button
                className="textbtn"
                onClick={() =>
                  run(async () => {
                    await native('folder')
                  })
                }
              >
                <FolderOpen />
                Abrir pasta de dados
              </button>
            )}
            {!desktop && (
              <small>
                Limpar os dados do aplicativo ou navegador pode apagar seu orçamento local. Guarde
                uma cópia externa.
              </small>
            )}
            {busy && <small>Processando…</small>}
            {error && (
              <p className="red" role="alert">
                {error}
              </p>
            )}
            {info && <p className="green">{info}</p>}
          </>
        )}
      </div>
    </Dialog>
  )
}
