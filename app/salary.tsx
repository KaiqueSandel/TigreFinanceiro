'use client'
import { Check, ChevronDown } from 'lucide-react'
import { cash, label } from '@/lib/money'
import { calculateSalary, type SalaryDraft } from '@/lib/salary'
import { Dialog } from './ui'

type Props = {
  draft: SalaryDraft
  change: (next: SalaryDraft) => void
  period: string
  current: number
  close: () => void
  apply: (value: number) => void
}

export function SalaryCalculator({ draft, change, period, current, close, apply }: Props) {
  const eligible = period.startsWith('2026-')
  const manual = draft.manual || !eligible
  const { result, error } = calculateSalary({ ...draft, manual }, period)
  function field(
    key: Exclude<keyof SalaryDraft, 'manual' | 'useVT'>,
    title: string,
    hint = '0,00',
  ) {
    const count = key === 'dependents'
    return (
      <label>
        {title}
        <input
          inputMode={count ? 'numeric' : 'decimal'}
          autoComplete="off"
          maxLength={count ? 2 : 18}
          value={draft[key]}
          placeholder={hint}
          onChange={(e) => change({ ...draft, [key]: e.target.value })}
        />
      </label>
    )
  }
  return (
    <Dialog title="Salário líquido" close={close}>
      <div className="stack salaryCalc">
        <div className="segments" role="group" aria-label="Cálculo de descontos">
          {[false, true].map((option) => (
            <button
              key={String(option)}
              type="button"
              disabled={!option && !eligible}
              aria-pressed={manual === option}
              className={manual === option ? 'chosen' : ''}
              onClick={() => change({ ...draft, manual: option })}
            >
              {option ? 'Meu holerite' : 'Estimar CLT'}
            </button>
          ))}
        </div>
        <p>
          {manual
            ? eligible
              ? 'Informe os descontos do holerite em reais. Use zero se não houver INSS ou IRRF.'
              : 'Estimativa disponível para 2026. Neste mês, informe os descontos do holerite em reais.'
            : 'Estimativa para um emprego CLT, em um mês normal de 2026. Confira os valores no holerite.'}
        </p>
        <div className={manual ? '' : 'fields'}>
          {field('gross', 'Salário bruto (R$)', 'Ex. 3.500,00')}
          {!manual && field('dependents', 'Dependentes no IR', '0')}
        </div>
        {manual ? (
          <div className="fields">
            {field('inss', 'INSS (R$)')}
            {field('irrf', 'IRRF (R$)')}
          </div>
        ) : (
          <label className="check">
            <input
              type="checkbox"
              checked={draft.useVT}
              onChange={(e) => change({ ...draft, useVT: e.target.checked })}
            />
            Recebo vale-transporte
          </label>
        )}
        {!manual && draft.useVT && (
          <>
            <div className="fields">
              {field('vtCost', 'Custo mensal do VT (R$)')}
              {field('basic', 'Salário básico (R$)', 'Igual ao bruto')}
            </div>
            <small>
              Usamos o menor valor entre o custo do transporte e 6% do salário básico. Informe o
              básico se o bruto incluir adicionais.
            </small>
          </>
        )}
        <div className={manual ? 'fields' : ''}>
          {manual && field('transport', 'Desconto de VT (R$)')}
          {field('other', 'Outros descontos (R$)')}
        </div>
        <div className="salaryResult" aria-live="polite" aria-atomic="true">
          {result ? (
            <>
              <dl>
                <div>
                  <dt>Salário bruto</dt>
                  <dd>{cash(result.amount)}</dd>
                </div>
                {(
                  [
                    ['INSS', result.inss],
                    ['IRRF', result.irrf],
                    ['Vale-transporte', result.transport],
                    ['Outros descontos', result.other],
                  ] as const
                ).map(([title, value]) => (
                  <div key={title}>
                    <dt>{title}</dt>
                    <dd>
                      {value > 0 ? '− ' : ''}
                      {cash(value)}
                    </dd>
                  </div>
                ))}
                <div className="netRow">
                  <dt>Salário líquido</dt>
                  <dd>{cash(result.net)}</dd>
                </div>
              </dl>
              {result.estimate && (
                <details>
                  <summary>
                    Como foi calculado o IRRF? <ChevronDown />
                  </summary>
                  <p>
                    Base de {cash(result.estimate.taxable)} com{' '}
                    {result.estimate.simplified
                      ? 'desconto simplificado'
                      : 'deduções legais de INSS e dependentes'}
                    . Redução mensal de {cash(result.estimate.reduction)}.
                    {result.estimate.waived ? ' Retenção dispensada até R$ 10,00.' : ''} VT e outros
                    descontos só afetam o líquido.
                  </p>
                </details>
              )}
            </>
          ) : (
            <p className={draft.gross ? 'red' : ''}>
              {draft.gross ? error : 'Digite o salário bruto para ver o líquido e os descontos.'}
            </p>
          )}
        </div>
        <small>
          {current
            ? 'O valor substituirá a renda de ' + cash(current)
            : 'O valor preencherá a renda mensal'}{' '}
          a partir de {label(period).toLowerCase()}. Só a renda final será gravada ao salvar o
          perfil.
        </small>
        <div className="row">
          <button type="button" className="soft" onClick={close}>
            Voltar
          </button>
          <button
            type="button"
            className="primary grow"
            disabled={!result}
            onClick={() => result && apply(result.net)}
          >
            <Check />
            Usar salário líquido
          </button>
        </div>
      </div>
    </Dialog>
  )
}
