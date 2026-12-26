'use client'
import { useState } from 'react'
import {
  Calculator,
  Trash2,
  CalendarClock,
  ArrowDownLeft,
  ArrowUpRight,
  Layers,
  PlusCircle,
  MinusCircle,
} from 'lucide-react'
import {
  cash,
  cents,
  colors,
  dateBR,
  days,
  kinds,
  month,
  schedule,
  shift,
  validDate,
  type Item,
  type Ledger,
  baseIncome,
} from '@/lib/money'
import { Dialog, ItemIcon } from './ui'
import { SalaryCalculator } from './salary'
import { applyIncome, emptySalary } from '@/lib/salary'
import { importCSV } from '@/lib/csv'
export type Draft = Omit<Item, 'id'>
type Basic = { close: () => void; now: string }
export type EntryParams = {
  edit?: Item
  draft?: Draft
  bill?: boolean
  future?: boolean
  sim?: { count: number; price: number; date: string }
}
export function EntryForm({
  close,
  now,
  start,
  data,
  params,
  save,
  remove,
}: Basic & {
  start: string
  data: Ledger
  params: EntryParams
  save: (entries: Item[]) => void
  remove: (x: Item) => void
}) {
  const { edit, draft, bill } = params
  const init = edit || draft
  const scheduledAtStart = init?.scheduled || params.future
  const [kind, setKind] = useState(
    scheduledAtStart
      ? 'Lançamento futuro'
      : init?.income
        ? 'Receita'
        : bill
          ? 'Parcelamento'
          : 'Despesa',
  )
  const [credit, setCredit] = useState(!!init?.income)
  const tomorrow = days(now, 1)
  const [futureDay, setFutureDay] = useState(
    init?.day && init.day > now ? init.day : start > now ? start : tomorrow,
  )
  const [type, setType] = useState(init?.type || (bill ? 'Compra parcelada' : 'Despesa comum'))
  const [name, setName] = useState(init?.name || '')
  const [amount, setAmount] = useState(
    params.sim
      ? (params.sim.price / 100).toFixed(2).replace('.', ',')
      : init
        ? (init.cents / 100).toFixed(2).replace('.', ',')
        : '',
  )
  const [cat, setCat] = useState(init?.category || kinds[type] || 'Outros')
  const [day, setDay] = useState(init?.day || start)
  const [bought, setBought] = useState(init?.bought || now)
  const [first, setFirst] = useState(params.sim?.date || (bill ? shift(now, 1) : start))
  const [installments, setCount] = useState(String(params.sim?.count || 2))
  const [fixed, setFixed] = useState(!!params.sim)
  const [each, setEach] = useState(false)
  const [remaining, setRemaining] = useState<string | null>(null)
  const [paid, setPaid] = useState(init?.paid ?? (!bill && start <= now))
  const [error, setError] = useState('')
  const isGroup = kind === 'Parcelamento'
  const future = kind === 'Lançamento futuro'
  const income = kind === 'Receita' || (future && credit)
  const count = Math.min(600, Math.max(1, Math.floor(+installments || 1)))
  const valid = validDate(first)
  const parts = valid
    ? schedule(first, count, cents(amount), each).map((p, i) =>
        !fixed && validDate(bought) ? { ...p, day: shift(bought, i + 1) } : p,
      )
    : []
  const estimate = parts.filter((x) => x.day >= now).length
  const left = remaining === null ? estimate : +remaining
  const money = cents(amount)
  const recurring = !future && !isGroup && !income && !edit
  const group = edit?.group ? data.items.filter((x) => x.group === edit.group) : []
  function changeKind(k: string) {
    if (k === kind) return
    if (k === 'Lançamento futuro' && !future) {
      setCredit(income)
      if (day > now) setFutureDay(day)
    }
    if (future && k !== kind && edit?.scheduled) {
      setDay(now)
      setPaid(true)
    }
    setKind(k)
    setError('')
    if (k === 'Parcelamento') {
      if (type === 'Despesa comum') {
        setType('Compra parcelada')
        setCat('Compras')
      }
      setFirst(shift(bought, 1))
      setFixed(false)
      setRemaining(null)
    }
    if ((k === 'Despesa' || k === 'Lançamento futuro') && type === 'Compra parcelada') {
      setType('Despesa comum')
      setCat('Outros')
    }
    if (k !== 'Receita' && cat === 'Receitas') {
      setType('Despesa comum')
      setCat('Outros')
    }
  }
  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!money) return setError('Digite um valor positivo, por exemplo 45,90.')
    if (!name.trim()) return setError('Informe a descrição.')
    const base = {
      name: name.trim(),
      income,
      category: income ? 'Receitas' : cat === 'Receitas' ? 'Outros' : cat,
      type: income ? 'Receita extra' : type === 'Receita extra' ? 'Despesa comum' : type,
    }
    if (future) {
      if (!validDate(futureDay) || futureDay <= now)
        return setError('Escolha uma data a partir de amanhã.')
      save([
        {
          ...edit,
          ...base,
          id: edit?.id || crypto.randomUUID(),
          day: futureDay,
          cents: money,
          paid: false,
          scheduled: true,
        },
      ])
    } else if (isGroup) {
      if (!valid || !validDate(bought) || first < bought)
        return setError('O primeiro vencimento precisa ser na data da compra ou depois dela.')
      if (
        !validDate(parts[count - 1].day) ||
        count < 2 ||
        count !== +installments ||
        left < 0 ||
        left > count ||
        !Number.isInteger(left)
      )
        return setError('Confira as datas e a quantidade de parcelas.')
      if (!each && money < count) return setError('Cada parcela deve ser de pelo menos R$ 0,01.')
      const group = crypto.randomUUID()
      save(
        parts.map((part, i) => ({
          ...base,
          ...part,
          id: crypto.randomUUID(),
          group,
          index: i + 1,
          count,
          bought,
          paid: i < count - left,
        })),
      )
    } else {
      if (!validDate(day)) return setError('Informe uma data válida.')
      const row = { ...edit, ...base, id: edit?.id || crypto.randomUUID(), day, cents: money, paid }
      delete row.scheduled
      save([row])
    }
  }
  return (
    <Dialog
      title={
        edit
          ? 'Editar lançamento'
          : draft
            ? 'Conferir lançamento'
            : bill
              ? 'Nova conta ou parcela'
              : 'Novo lançamento'
      }
      close={close}
    >
      <form onSubmit={submit} className="stack">
        {edit?.group ? (
          <div className="note">
            Parcela {edit.index} de {edit.count} · {group.filter((x) => !x.paid).length} em aberto
            <br />
            Compra em {dateBR(edit.bought!)}. A edição vale apenas para esta parcela.
          </div>
        ) : (
          <div className="segments entryKinds" role="group" aria-label="Tipo de lançamento">
            {['Despesa', 'Receita', ...(!edit ? ['Parcelamento'] : []), 'Lançamento futuro'].map(
              (k) => {
                const Icon =
                  k === 'Despesa'
                    ? MinusCircle
                    : k === 'Receita'
                      ? PlusCircle
                      : k === 'Parcelamento'
                        ? Layers
                        : CalendarClock
                return (
                  <button
                    key={k}
                    aria-pressed={kind === k}
                    className={kind === k ? 'chosen' : ''}
                    type="button"
                    onClick={() => changeKind(k)}
                  >
                    <Icon aria-hidden="true" />
                    {k}
                  </button>
                )
              },
            )}
          </div>
        )}
        {future && (
          <div className="direction" role="group" aria-label="Movimentação">
            <button
              type="button"
              className="outgoing"
              aria-pressed={!credit}
              onClick={() => {
                setCredit(false)
                if (cat === 'Receitas') setCat('Outros')
              }}
            >
              <ArrowUpRight aria-hidden="true" />
              Saída
            </button>
            <button
              type="button"
              className="incoming"
              aria-pressed={credit}
              onClick={() => setCredit(true)}
            >
              <ArrowDownLeft aria-hidden="true" />
              Entrada
            </button>
          </div>
        )}
        {!income && !future && (
          <label>
            Tipo de conta
            <select
              value={type}
              onChange={(e) => {
                const k = e.target.value
                setType(k)
                setCat(kinds[k] || 'Outros')
                if (!name || name === type)
                  setName(k === 'Despesa comum' || k === 'Compra parcelada' ? '' : k)
                if (k === 'Compra parcelada' && !edit) {
                  changeKind('Parcelamento')
                  setCat('Compras')
                }
                if (recurring && !['Despesa comum', 'Pix', 'Supermercado'].includes(k))
                  setPaid(false)
              }}
            >
              {Object.keys(kinds)
                .concat(Object.hasOwn(kinds, type) ? [] : [type])
                .map((k) => (
                  <option key={k}>{k}</option>
                ))}
            </select>
          </label>
        )}
        <label>
          Descrição
          <input
            required
            maxLength={96}
            value={name}
            placeholder={
              income
                ? 'Ex. Trabalho extra'
                : future
                  ? 'Ex. Internet'
                  : 'Ex. Supermercado ou Cartão Nubank'
            }
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        {isGroup && (
          <div className="segments">
            {['Valor total', 'Valor por parcela'].map((k, i) => (
              <button
                type="button"
                key={k}
                className={each === !!i ? 'chosen' : ''}
                onClick={() => setEach(!!i)}
              >
                {k}
              </button>
            ))}
          </div>
        )}
        <div className="fields">
          <label>
            {isGroup ? (each ? 'Parcela' : 'Total') : 'Valor'} (R$)
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              placeholder="0,00"
              required
              maxLength={18}
            />
          </label>
          {income ? (
            <label>
              {future ? 'Data agendada' : 'Data da receita'}
              <input
                min={future ? tomorrow : undefined}
                max="2199-12-31"
                type="date"
                required
                value={future ? futureDay : day}
                onChange={(e) => {
                  if (future) return setFutureDay(e.target.value)
                  setDay(e.target.value)
                  setPaid(e.target.value <= now)
                }}
              />
            </label>
          ) : (
            <label>
              Categoria
              <select value={cat} onChange={(e) => setCat(e.target.value)}>
                {Object.keys(colors)
                  .filter((k) => k !== 'Receitas')
                  .map((k) => (
                    <option key={k}>{k}</option>
                  ))}
              </select>
            </label>
          )}
        </div>
        {future ? (
          <>
            {!income && (
              <label>
                Data agendada
                <input
                  type="date"
                  required
                  min={tomorrow}
                  max="2199-12-31"
                  value={futureDay}
                  onChange={(e) => setFutureDay(e.target.value)}
                />
              </label>
            )}
            <div className="scheduleNote" role="status">
              <CalendarClock aria-hidden="true" />
              <div>
                <b>
                  {validDate(futureDay) && futureDay > now
                    ? (income ? 'Entrada' : 'Saída') +
                      (money ? ' de ' + cash(money) : '') +
                      ' em ' +
                      dateBR(futureDay)
                    : 'Escolha uma data futura'}
                </b>
                <small>
                  O valor já entra na previsão. O saldo disponível muda na data agendada, sem
                  movimentar sua conta bancária.
                </small>
                {income && (
                  <small>Inclua só valores extras, sem repetir o salário do perfil.</small>
                )}
              </div>
            </div>
          </>
        ) : isGroup ? (
          <>
            <div className="fields">
              <label>
                Data da compra
                <input
                  type="date"
                  required
                  value={bought}
                  onChange={(e) => {
                    setBought(e.target.value)
                    if (!fixed && validDate(e.target.value)) setFirst(shift(e.target.value, 1))
                    setRemaining(null)
                  }}
                />
              </label>
              <label>
                1º vencimento
                <input
                  type="date"
                  required
                  min={bought}
                  value={first}
                  onChange={(e) => {
                    setFixed(true)
                    setFirst(e.target.value)
                    setRemaining(null)
                  }}
                />
              </label>
            </div>
            <div className="fields">
              <label>
                Total de parcelas
                <input
                  type="number"
                  inputMode="numeric"
                  required
                  min="2"
                  max="600"
                  value={installments}
                  onChange={(e) => {
                    setCount(e.target.value)
                    setRemaining(null)
                  }}
                />
              </label>
              <label>
                Parcelas restantes
                <input
                  type="number"
                  inputMode="numeric"
                  required
                  min="0"
                  max={count}
                  value={remaining ?? estimate}
                  onChange={(e) => setRemaining(e.target.value)}
                />
              </label>
            </div>
            <div className="note">
              <b>
                {!each && money % count !== 0
                  ? (money % count) +
                    '× ' +
                    cash(parts[0]?.cents || 0) +
                    ' e ' +
                    (count - (money % count)) +
                    '× ' +
                    cash(parts[count - 1]?.cents || 0)
                  : count + '× ' + cash(parts[0]?.cents || 0)}{' '}
                · Total {cash(sumParts(parts))}
              </b>
              {valid && (
                <p>
                  Último vencimento em {dateBR(parts[count - 1].day)}. Pela data de hoje, restam{' '}
                  {estimate} vencimentos. Ajuste as restantes se houver atraso ou adiantamento.
                </p>
              )}
              <p>
                Ao salvar, as primeiras {Math.max(0, count - left)} parcelas ficarão pagas. As
                próximas só serão baixadas quando você confirmar o pagamento.
              </p>
            </div>
          </>
        ) : (
          <>
            {!income && (
              <label>
                Data ou vencimento
                <input
                  type="date"
                  value={day}
                  required
                  onChange={(e) => {
                    setDay(e.target.value)
                    if (e.target.value > now) setPaid(false)
                  }}
                />
              </label>
            )}
            <label className="check">
              <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} />
              {income ? 'Já recebi este valor' : 'Já paguei esta despesa'}
            </label>
            {income ? (
              <small>
                Registre apenas receitas extras. A renda mensal já entra automaticamente no
                orçamento.
              </small>
            ) : (
              recurring && (
                <button
                  type="button"
                  className="textbtn"
                  onClick={() => {
                    changeKind('Parcelamento')
                    setFirst(day)
                    setBought(day < now ? day : now)
                    setEach(true)
                    setCount('12')
                    setFixed(true)
                    setCat(cat)
                    setType(type)
                  }}
                >
                  Repetir mensalmente
                </button>
              )
            )}
          </>
        )}
        {error && (
          <div className="red" role="alert">
            {error}
          </div>
        )}
        <div className="row actions">
          {edit && (
            <button
              type="button"
              className="icon danger"
              aria-label="Excluir lançamento"
              onClick={() => remove(edit)}
            >
              <Trash2 />
            </button>
          )}
          <button className="primary grow">
            {future
              ? edit
                ? 'Salvar agendamento'
                : income
                  ? 'Agendar entrada'
                  : 'Agendar saída'
              : edit
                ? 'Salvar alterações'
                : isGroup
                  ? 'Salvar parcelas'
                  : 'Salvar lançamento'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}
function sumParts(p: { cents: number }[]) {
  return p.reduce((a, b) => a + b.cents, 0)
}

export function Setup({
  data,
  now,
  first,
  close,
  save,
}: {
  data: Ledger
  now: string
  first: boolean
  close: () => void
  save: (v: Ledger) => void
}) {
  const [name, setName] = useState(first ? '' : data.name)
  const [m, setM] = useState(month(now))
  const [income, setIncome] = useState(
    first ? '' : (baseIncome(data, m) / 100).toFixed(2).replace('.', ','),
  )
  const [error, setError] = useState('')
  const [calculating, setCalculating] = useState(false)
  const [draft, setDraft] = useState(emptySalary)
  const [applied, setApplied] = useState(false)
  if (calculating)
    return (
      <SalaryCalculator
        draft={draft}
        change={setDraft}
        period={m}
        current={cents(income)}
        close={() => setCalculating(false)}
        apply={(amount) => {
          setIncome((amount / 100).toFixed(2).replace('.', ','))
          setApplied(true)
          setError('')
          setCalculating(false)
        }}
      />
    )
  return (
    <Dialog title={first ? 'Comece seu orçamento' : 'Perfil e renda mensal'} close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim() || !cents(income) || !validDate(m + '-01'))
            return setError('Preencha o nome e uma renda mensal maior que zero.')
          save(applyIncome(first ? null : data, name, m, cents(income)))
        }}
      >
        {first && (
          <p>
            Os exemplos serão removidos. Seu orçamento é local. Se outra pessoa usar este
            computador, usem perfis separados do navegador ou do Windows.
          </p>
        )}
        <label>
          Como podemos chamar você?
          <input
            required
            value={name}
            maxLength={48}
            onChange={(e) => setName(e.target.value)}
            autoComplete="given-name"
            placeholder="Seu nome"
          />
        </label>
        {!first && (
          <label>
            A partir de qual mês?
            <input
              type="month"
              required
              value={m}
              onChange={(e) => {
                setM(e.target.value)
                setApplied(false)
                setDraft(emptySalary)
                if (e.target.value)
                  setIncome((baseIncome(data, e.target.value) / 100).toFixed(2).replace('.', ','))
              }}
            />
          </label>
        )}
        <label>
          Renda mensal total (R$)
          <input
            inputMode="decimal"
            value={income}
            maxLength={18}
            required
            placeholder="0,00"
            onChange={(e) => {
              setApplied(false)
              setIncome(e.target.value)
            }}
          />
        </label>
        <button
          type="button"
          className="salaryLauncher"
          disabled={!validDate(m + '-01')}
          onClick={() => setCalculating(true)}
        >
          <Calculator />
          <span>
            Calcular salário líquido<small>Salário bruto, INSS, IRRF e outros descontos</small>
          </span>
        </button>
        {applied && (
          <small className="green" role="status">
            Líquido aplicado. Confira a renda antes de salvar. Você pode incluir outras rendas fixas
            no mesmo campo.
          </small>
        )}
        <div className="note">
          Some todas as fontes de renda fixa que você tem disponíveis no mês. O limite seguro de 80%
          será de <b>{cash(Math.floor(cents(income) * 0.8))}</b>.
        </div>
        {error && (
          <span role="alert" className="red">
            {error}
          </span>
        )}
        <button className="primary">{first ? 'Começar a usar' : 'Salvar perfil'}</button>
      </form>
    </Dialog>
  )
}
export function Remove({
  options,
  all,
  close,
  confirm,
}: {
  options: Item[]
  all: Item[]
  close: () => void
  confirm: (ids: string[]) => void
}) {
  const [selected, set] = useState(options.length === 1 ? options[0] : null)
  const [scope, scopeSet] = useState('one')
  const affected = selected
    ? scope === 'one'
      ? [selected]
      : all.filter(
          (x) => x.group === selected.group && (scope === 'all' || x.index! >= selected.index!),
        )
    : []
  return (
    <Dialog
      title={
        selected?.scheduled
          ? 'Cancelar agendamento?'
          : selected
            ? 'Excluir lançamento?'
            : 'Qual lançamento deseja excluir?'
      }
      close={close}
    >
      <div className="stack">
        {selected ? (
          <>
            <div className="row box">
              <ItemIcon x={selected} />
              <span className="grow">
                {selected.name}
                <small>{dateBR(selected.day)}</small>
              </span>
              <b>{cash(selected.cents)}</b>
            </div>
            {selected.group && (
              <label>
                Parcelas a excluir
                <select value={scope} onChange={(e) => scopeSet(e.target.value)}>
                  <option value="one">Somente esta parcela</option>
                  <option value="next">Esta e as próximas</option>
                  <option value="all">Todas as parcelas</option>
                </select>
              </label>
            )}
            <p>
              {affected.length}{' '}
              {affected.length > 1 ? 'lançamentos serão removidos' : 'lançamento será removido'}. O
              orçamento será recalculado.
            </p>
            <div className="row">
              <button className="soft grow" onClick={close}>
                {selected.scheduled ? 'Manter' : 'Cancelar'}
              </button>
              <button
                className="primary dangerfill grow"
                onClick={() => confirm(affected.map((x) => x.id))}
              >
                <Trash2 />
                Excluir
              </button>
            </div>
          </>
        ) : (
          options.map((x) => (
            <button className="soft between" key={x.id} onClick={() => set(x)}>
              {x.name} · {dateBR(x.day)} <b>{cash(x.cents)}</b>
            </button>
          ))
        )}
      </div>
    </Dialog>
  )
}
export function Importer({
  data,
  close,
  save,
  demo,
}: {
  demo: boolean
  data: Ledger
  close: () => void
  save: (items: Item[]) => void
}) {
  const [review, set] = useState<ReturnType<typeof importCSV> | null>(null)
  const [ids, select] = useState<string[]>([])
  const [error, setError] = useState('')
  const ready = review?.items.filter((x) => ids.includes(x.id)) || []
  return (
    <Dialog title="Importar do Mercado Pago" close={close} wide>
      <div className="stack">
        {demo && (
          <div className="note">
            Na demonstração, use somente arquivos de teste. Para importar e salvar seus dados,
            inicie seu perfil.
          </div>
        )}
        <p>
          Baixe o CSV de <b>Dinheiro em conta</b> em Relatórios e faturamento no Mercado Pago. Use
          cabeçalhos em inglês com TRANSACTION_DATE, TRANSACTION_TYPE, SETTLEMENT_NET_AMOUNT e
          SOURCE_ID. Também aceitamos Data, Descrição e Valor com despesas negativas.
        </p>
        <label>
          Arquivo CSV em reais
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              setError('')
              set(null)
              select([])
              if (!file) return
              try {
                if (file.size > 3000000) throw Error('Escolha um arquivo de até 3 MB.')
                const result = importCSV(await file.text(), data.items)
                if (result.items.length > 1500)
                  throw Error('Divida o relatório em períodos menores de até 1.500 lançamentos.')
                set(result)
                select(result.items.filter((x) => !x.income).map((x) => x.id))
              } catch (e) {
                setError((e as Error).message)
              }
            }}
          />
        </label>
        {error && (
          <span className="red" role="alert">
            {error}
          </span>
        )}
        {review && (
          <>
            <div className="note">
              {review.items.length} disponíveis · {review.dupes} possíveis duplicados ·{' '}
              {review.invalid} linhas inválidas ou sem valor. Confira as despesas já lançadas.
              Selecione somente entradas extras para não duplicar a renda fixa.
            </div>
            <div className="scrollList">
              {review.items.map((x) => (
                <label className="check" key={x.id}>
                  <input
                    type="checkbox"
                    checked={ids.includes(x.id)}
                    onChange={(e) =>
                      select(e.target.checked ? [...ids, x.id] : ids.filter((i) => i !== x.id))
                    }
                  />
                  <span className="grow">
                    {x.name}
                    <small>{dateBR(x.day)}</small>
                  </span>
                  <b className={x.income ? 'green' : ''}>
                    {x.income ? '+' : '−'} {cash(x.cents)}
                  </b>
                </label>
              ))}
            </div>
            <button className="primary" disabled={!ready.length} onClick={() => save(ready)}>
              Importar selecionados ({ready.length})
            </button>
          </>
        )}
        <small>
          O arquivo é processado localmente. Confira os sinais de entrada e saída antes de importar.
        </small>
      </div>
    </Dialog>
  )
}
