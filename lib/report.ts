import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib'
import { type Ledger, cash, label, dateBR, sum, baseIncome } from './money'
import { analyze, percent } from './analysis'

export async function reportPDF(db: Ledger, m: string, now: string, demo: boolean) {
  const { t, cats, stores, late, limits, warnings, flagged, comparison, pct, next } = analyze(
    db,
    m,
    now,
  )
  const doc = await PDFDocument.create()
  doc.setTitle('Tigre Financeiro | ' + label(m))
  const regular = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const ink = rgb(0.094, 0.086, 0.15),
    muted = rgb(0.345, 0.34, 0.41),
    violet = rgb(0.41, 0.19, 0.78),
    paper = rgb(1, 1, 1),
    pale = rgb(0.96, 0.945, 0.995),
    red = rgb(0.72, 0.15, 0.29)
  const safe = (s: string) =>
    s
      .normalize('NFC')
      .replace(/[\r\n\t\u00a0]/g, ' ')
      .replace(/[^\x20-\x7e\xa0-\xff–—•…]/gu, '?')
  let page = doc.addPage([595, 842]),
    y = 0
  function text(
    s: string,
    x: number,
    top: number,
    size = 11,
    font: PDFFont = regular,
    color = ink,
    width = 510,
    right = false,
  ) {
    let v = safe(s)
    if (font.widthOfTextAtSize(v, size) > width) {
      while (v.length && font.widthOfTextAtSize(v + '…', size) > width) v = v.slice(0, -1)
      v += '…'
    }
    page.drawText(v, {
      x: right ? x - font.widthOfTextAtSize(v, size) : x,
      y: 842 - top - size,
      size,
      font,
      color,
    })
  }
  function rect(x: number, top: number, w: number, h: number, color = pale) {
    page.drawRectangle({ x, y: 842 - top - h, width: w, height: h, color })
  }
  function head(title: string) {
    rect(0, 0, 595, 84, ink)
    rect(0, 84, 595, 4, violet)
    text(
      'TIGRE   /   FINANCEIRO' + (demo ? '     •     DEMONSTRAÇÃO' : ''),
      36,
      16,
      10,
      bold,
      rgb(0.79, 0.68, 1),
    )
    text(title, 36, 36, 23, bold, paper, 345)
    text(label(m), 559, 41, 14, bold, paper, 172, true)
    y = 110
  }
  function more(title = 'Relatório mensal') {
    page = doc.addPage([595, 842])
    head(title)
  }
  function fit(n: number) {
    if (y + n > 786) more()
  }
  function title(name: string, need = 54) {
    fit(need)
    text(name, 36, y, 14, bold)
    y += 23
  }
  function line(name: string, value: string, color = ink) {
    fit(24)
    text(name, 36, y, 10.5, regular, ink, 335)
    text(value, 559, y, 10.5, bold, color, 178, true)
    rect(36, y + 17, 523, 0.7, rgb(0.9, 0.89, 0.93))
    y += 23
  }
  function para(s: string, color = muted) {
    const words = safe(s).split(' ')
    let row = ''
    for (const word of words) {
      if (regular.widthOfTextAtSize(row + ' ' + word, 10) > 516 && row) {
        fit(15)
        text(row, 36, y, 10, regular, color)
        y += 14
        row = ''
      }
      row += (row ? ' ' : '') + word
    }
    if (row) {
      fit(15)
      text(row, 36, y, 10, regular, color)
      y += 14
    }
    y += 7
  }
  head('Relatório mensal')
  text('Orçamento de ' + db.name + '    /    Emitido em ' + dateBR(now), 36, y, 10, regular, muted)
  y += 24
  const tiles = [
    ['Renda do mês', cash(t.income)],
    ['Despesas', cash(t.spent)],
    ['Saldo previsto', cash(t.free)],
  ]
  tiles.forEach(([k, v], i) => {
    const x = 36 + 176 * i
    rect(x, y, 170, 62)
    text(k, x + 10, y + 10, 10, regular, muted)
    text(v, x + 10, y + 27, v.length > 16 ? 11 : 15, bold, i === 2 && t.free < 0 ? red : violet, 150)
  })
  y += 76
  para(
    'Renda fixa de ' +
      cash(baseIncome(db, m)) +
      ' e extras recebidos de ' +
      cash(t.extra) +
      '. As despesas incluem ' +
      cash(t.spent - t.debt) +
      ' pagos e ' +
      cash(t.debt) +
      ' em aberto, pelo mês do vencimento.',
  )
  if (t.scheduledIn || t.scheduledOut) {
    line('Saldo disponível no orçamento', cash(t.available))
    line('Entradas agendadas na previsão', cash(t.scheduledIn))
    line('Saídas agendadas já incluídas nas despesas', cash(t.scheduledOut))
  }
  line('Comprometimento da renda • ' + t.health, percent(t.used), t.used >= 80 ? red : violet)
  line(
    t.spent > t.limit ? 'Acima do limite de 80%' : 'Margem até o limite de 80%',
    cash(Math.abs(t.limit - t.spent)),
  )
  line(
    'Diferença de despesas em relação ao mês anterior',
    comparison === null ? 'Sem base anterior' : (comparison > 0 ? '+' : '') + percent(comparison),
  )
  line('Vencidas e em aberto neste mês (' + late.length + ')', cash(sum(late)), late.length ? red : ink)
  y += 9
  title('Onde você mais gastou')
  if (!cats.length) para('Nenhuma despesa no período.')
  for (const c of cats) {
    fit(21)
    text(c.name, 36, y, 10.5, bold, ink, 118)
    rect(166, y + 4, 192, 6)
    rect(166, y + 4, (192 * c.amount) / t.spent, 6, violet)
    text(percent(pct(c.amount)), 425, y, 10, regular, muted, 62, true)
    text(cash(c.amount), 559, y, 10.5, bold, ink, 128, true)
    y += 21
  }
  y += 9
  title('Maiores gastos por descrição')
  for (const s of stores.slice(0, 5)) line(s.name + '  (' + s.n + '×)', cash(s.amount))
  if (!stores.length) para('Nenhuma compra identificada.')
  y += 7
  title('Pontos de atenção', Math.min(210, 80 + warnings.length * 55))
  para(
    'Total para revisar: ' +
      cash(flagged) +
      '. Os alertas são sugestões baseadas em palavras e categorias. Cada compra entra uma vez nesse total.',
  )
  for (const w of warnings) {
    fit(72)
    line(w.name + '  (' + w.items.length + '×)', cash(w.amount), red)
    para(w.tip)
  }
  if (!warnings.length) para('Nenhum lançamento correspondeu às regras de atenção.')
  if (limits.length) {
    title('Limites por categoria')
    for (const lim of limits)
      line(
        lim.name + ' • ' + percent(lim.ratio),
        cash(lim.used) + ' / ' + cash(lim.cap),
        lim.ratio >= 100 ? red : ink,
      )
  }
  if (next.expenses.length || next.scheduledIn) {
    title('Mês seguinte')
    line('Compromissos já lançados', cash(next.spent))
    if (next.scheduledIn) line('Entradas agendadas', cash(next.scheduledIn))
  }
  para(
    'A comparação considera os meses inteiros conforme os dados cadastrados até a emissão. O saldo previsto pode diferir do saldo bancário.',
  )
  if (t.items.length) {
    function table(first = false) {
      if (first && y + 72 + Math.min(t.items.length, 6) * 20 < 766) {
        y += 12
        title('Detalhamento do mês')
      } else more('Detalhamento do mês')
      rect(36, y, 523, 24, pale)
      ;['Data', 'Descrição', 'Categoria', 'Situação', 'Valor'].forEach((s, i) =>
        text(s, [42, 105, 290, 379, 552][i], y + 6, 9, bold, violet, 120, i === 4),
      )
      y += 30
    }
    table(true)
    const marks = new Set(warnings.flatMap((c) => c.items.map((i) => i.id)))
    for (const item of t.items) {
      if (y > 758) table()
      const sign = item.income ? '+ ' : '- ',
        warn = marks.has(item.id)
      text(dateBR(item.day), 42, y, 9)
      text(
        (warn ? '* ' : '') + (item.group ? item.index + '/' + item.count + ' ' : '') + item.name,
        105,
        y,
        9,
        regular,
        warn ? red : ink,
        179,
      )
      text(item.category, 290, y, 9, regular, ink, 85)
      text(
        item.scheduled
          ? 'Agendado'
          : item.paid
            ? item.income
              ? 'Recebido'
              : 'Pago'
            : item.day < now
              ? 'Em atraso'
              : 'Pendente',
        379,
        y,
        9,
        regular,
        ink,
        58,
      )
      text(sign + cash(item.cents), 552, y, 9, bold, ink, 114, true)
      rect(36, y + 15, 523, 0.6, pale)
      y += 20
    }
    text(
      '* Lançamento sinalizado para revisão. A renda fixa consta no resumo.',
      36,
      787,
      9,
      regular,
      muted,
    )
  }
  const pages = doc.getPages()
  pages.forEach((p, i) => {
    page = p
    rect(36, 805, 523, 1, pale)
    text('Tigre Financeiro   /   Uso pessoal   /   ' + label(m), 36, 813, 9, regular, muted)
    text(i + 1 + ' / ' + pages.length, 559, 813, 9, bold, violet, 65, true)
  })
  return doc.save()
}
