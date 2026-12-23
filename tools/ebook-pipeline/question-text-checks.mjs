// question-text-checks.mjs — measuring rules of UI-13 on the KGIU books: text of questions, sentence diagrams, situation tables,
// small screens. `measureQuestionText` runs inside the page and must stay self-contained: page.evaluate serialises it.

/** Runs in the page. */
export function measureQuestionText({ vw }) {
  const errors = []
  let count = 0
  const book = document.querySelector('[data-ebook-root]')?.dataset.book ?? ''
  if (!book.startsWith('korean-grammar-in-use/')) return { count, errors }
  const wide = vw >= 640
  const rect = (n) => n.getBoundingClientRect()
  const css = (n, pseudo) => getComputedStyle(n, pseudo)
  const px = (v) => Number.parseFloat(v) || 0
  const near = (a, b, d = 2) => Math.abs(a - b) <= d
  const all = (sel, root = document) => [...root.querySelectorAll(sel)].filter((n) => n.getClientRects().length > 0)
  const seen = (n) => n !== null && n.getClientRects().length > 0
  const lineRects = (n) => {
    const r = document.createRange()
    r.selectNodeContents(n)
    return [...r.getClientRects()].filter((q) => q.width > 0.5 && q.height > 0.5)
  }
  const check = (n, ok, msg) => {
    count += 1
    if (!ok) errors.push(`${n.closest('[data-block]')?.dataset.block ?? n.closest('[data-page-id]')?.dataset.pageId ?? '?'} ${typeof msg === 'function' ? msg() : msg}`)
  }

  // A blank and the signs that touch it share one line
  for (const bound of all('[data-inline-blank-bound]')) {
    const rects = lineRects(bound)
    const box = rect(bound.querySelector('.eb-inline-blank'))
    check(bound, rects.every((r) => (r.top + r.bottom) / 2 < box.bottom + 4 && r.bottom > box.top - 4), () => `dấu "${bound.textContent.trim()}" rời khỏi chỗ trống`)
  }

  // Turns of a dialogue in a question: every line of text starts at one edge, right of the labels
  for (const stem of all('[data-choice-lines]')) {
    const spoken = all('[data-choice-line]', stem).filter((line) => line.querySelector('[data-choice-line-speaker]'))
    if (spoken.length === 0) continue
    const label = Math.max(...spoken.map((line) => rect(line.querySelector('[data-choice-line-speaker]')).right))
    const lefts = spoken.flatMap((line) => [line.querySelector('[data-choice-line-text]'), ...all('p[lang]', line)].map((n) => Math.min(...lineRects(n).map((r) => r.left))))
    check(stem, lefts.every((x) => near(x, lefts[0], 6) && x >= label), () => `chữ lời thoại bắt đầu ở ${lefts.map(Math.round).join(', ')}, nhãn hết ở ${Math.round(label)}`)
  }

  // Checking an answer never narrows the question on a phone: the grade stands under it
  if (!wide) for (const head of all('[data-choice-head]')) check(head, css(head).flexDirection === 'column', 'nhãn chấm nằm cạnh đề ở màn hẹp')

  // Names printed on a picture stand between the picture and its bubbles
  for (const names of all('[data-picture-names]')) {
    const pic = names.parentElement.querySelector('[data-media-size]')
    const bubble = names.parentElement.querySelector('[data-picture-bubbles]')
    check(names, pic && rect(names).top >= rect(pic).bottom - 1 && (!bubble || rect(names).bottom <= rect(bubble).top + 1), 'tên trên tranh không nằm giữa tranh và bong bóng')
  }

  // Sentence diagrams: no scrolling on a phone; "part" underlines the marked letters only
  for (const table of all('[data-kgiu-table="sentence"]')) {
    const scroll = table.querySelector('.eb-cue-table-scroll')
    const scale = Number.parseFloat(css(table).getPropertyValue('--eb-font-scale')) || 1
    if (scale <= 1) check(table, scroll.scrollWidth <= scroll.clientWidth + 1, () => `sơ đồ câu tràn ${scroll.scrollWidth - scroll.clientWidth}px`)
    const part = table.dataset.sentenceMarks === 'part'
    const words = all('tbody tr:first-child td', table)
    check(table, words.every((td) => px(css(td).borderBottomWidth) > 0 !== part), 'gạch dưới cả từ không đúng loại sơ đồ')
    if (part) check(table, all('tbody tr:first-child .eb-text-bold', table).every((n) => px(css(n).borderBottomWidth) > 0), 'trợ từ không có gạch dưới')
  }

  // Conjugation tables of Advanced: a line under every cell that does not end the table, and between all columns
  if (book.endsWith('/advanced')) for (const table of all('[data-kgiu-table="default"] table')) {
    const rows = all('tbody tr', table)
    const cells = rows.flatMap((row) => [...row.children])
    // The line between two columns may belong to the cell on its left, such as a label over several rows
    const ruledFromLeft = (cell) => cells.some((c) => near(rect(c).right, rect(cell).left) && rect(c).top < rect(cell).bottom - 2 && rect(c).bottom > rect(cell).top + 2 && px(css(c).borderRightWidth) > 0)
    rows.forEach((row, idx) => {
      for (const cell of row.children) {
        if (idx + cell.rowSpan < rows.length) check(table, px(css(cell).borderBottomWidth) > 0, () => `thiếu vạch ngang dưới "${cell.textContent.trim().slice(0, 20)}"`)
        if (rect(cell).left > rect(table).left + 4) check(table, px(css(cell).borderLeftWidth) > 0 || ruledFromLeft(cell), () => `thiếu vạch dọc trước "${cell.textContent.trim().slice(0, 20)}"`)
      }
    })
  }

  // Compare tables: a line across several columns is ruled off from the row above and open to the cells it heads
  for (const cell of all('[data-kgiu-table="compare-table"] tbody td[colspan]:not([colspan="1"]):first-child')) {
    const row = cell.parentElement
    const above = [...(row.previousElementSibling?.children ?? [])].filter((c) => c.rowSpan === 1)
    check(cell, above.every((c) => px(css(c).borderBottomWidth) > 0), 'thiếu vạch trên dòng chung của nhiều cột')
    check(cell, px(css(cell).borderBottomWidth) === 0 && px(css(row).borderBottomWidth) === 0, 'thừa vạch dưới dòng chung của nhiều cột')
  }

  // Cards of a compare table: criteria one under the other, each with its translation at the same left edge
  for (const lead of all('[data-compare-criteria]')) {
    const parts = all('[data-compare-criterion]', lead)
    check(lead, parts.every((n, idx) => idx === 0 || rect(n).top >= rect(parts[idx - 1]).bottom - 1), 'tiêu chí của thẻ nằm cạnh nhau')
    for (const part of parts) {
      const lefts = all('span', part).filter((n) => n.childElementCount === 0).map((n) => Math.min(...lineRects(n).map((r) => r.left)))
      check(lead, lefts.every((x) => near(x, lefts[0], 3)), () => `tiêu chí và lời dịch lệch mép: ${lefts.map(Math.round).join(', ')}`)
    }
  }

  // Situation tables: a line under every row, one alignment per column, numbers on one line
  for (const table of all('[data-kgiu-table="situation-table"]')) {
    const rows = all('tbody tr', table)
    const cells = (row) => [...row.children].filter((c) => !c.querySelector('[data-cell-sign="arrow"]'))
    rows.slice(0, -1).forEach((row, idx) => check(table, cells(row).every((c) => px(css(c).borderBottomWidth) > 0), `thiếu vạch dưới hàng ${idx + 1}`))
    const alignments = new Map()
    for (const cell of rows.flatMap(cells)) {
      const key = Math.round(rect(cell).left)
      const text = cell.querySelector('[data-cell-phrase]') ?? cell
      alignments.set(key, (alignments.get(key) ?? new Set()).add(css(text).textAlign.replace('start', 'left')))
    }
    check(table, [...alignments.values()].every((set) => set.size === 1), 'một cột có ô canh giữa và ô canh trái')
    for (const head of all('tbody th', table)) if (/^\(\d+\)$/.test(head.textContent.trim())) check(table, lineRects(head).length <= 1 || new Set(lineRects(head).map((r) => Math.round(r.top))).size === 1, () => `số ${head.textContent} bị ngắt dòng`)
  }

  // The stitched frame of a chapter test runs above the page number
  for (const outer of all('.kgiu-int-test-outer')) {
    const line = rect(outer).bottom - px(css(outer, '::before').bottom)
    const number = [...outer.querySelectorAll('.kgiu-running-footer > :is(span)')].find((n) => /^\d+$/.test(n.textContent.trim()))
    if (number) check(outer, line <= rect(number).top + 1, () => `đường khung cách số trang ${Math.round(rect(number).top - line)}px`)
  }
  // The title of the book; the title of a chapter may be longer than a phone is wide
  for (const title of all('.kgiu-running-footer > span:has(strong)')) check(title, rect(title).height < px(css(title).fontSize) * 2.4, 'tên sách ở chân trang xuống hai dòng')

  // Opening pictures are never taller than the column is wide; a standing figure is up to 210px in a column of 150px
  for (const pic of all('[data-kgiu-example="warmup"] .eb-line-scene > img[data-media-slot]')) if (wide && book.endsWith('/beginner') && !pic.closest('[data-media-width]')) check(pic, rect(pic).height <= rect(pic).width * (pic.dataset.mediaShape === 'tall' ? 1.45 : 1) + 1, () => `tranh câu mẫu cao ${Math.round(rect(pic).height)}px, rộng ${Math.round(rect(pic).width)}px`)

  // Words of a picture that an exercise asks about read like text
  for (const cap of all('[data-frame-kind="exercise"] [data-block-kind="illustration-gallery"] figcaption:not([data-kgiu-gallery-cap])')) check(cap, px(css(cap).fontSize) >= 15, () => `lời trong tranh cỡ ${css(cap).fontSize}`)

  if (!wide) {
    for (const table of all('.kgiu-table-shell[data-kgiu-table="default"] table')) {
      if (!table.querySelector('tbody td img')) continue
      const scroll = table.closest('.eb-cue-table-scroll')
      check(table, scroll.scrollWidth <= scroll.clientWidth + 1, () => `bảng tranh tràn ${scroll.scrollWidth - scroll.clientWidth}px`)
    }
    for (const row of all('.kgiu-beg-conv-row')) {
      const [source, translated] = [row.querySelector('.kgiu-speaker + div'), row.querySelector('.kgiu-translation-line')]
      if (seen(source) && seen(translated)) check(row, near(rect(source).left, rect(translated).left), () => `dịch lệch chữ Hàn ${Math.round(rect(translated).left - rect(source).left)}px`)
    }
  }
  return { count, errors: [...new Set(errors)] }
}

/** Runs in the page, on a phone: no word of a picture legend is split over two lines (a line may break after "/"). */
export function measureLegendWords({ lang }) {
  const errors = []
  let count = 0
  for (const legend of document.querySelectorAll('[data-page-id] [data-picture-legend]')) {
    if (legend.getClientRects().length === 0) continue
    const walker = document.createTreeWalker(legend, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      for (const word of node.data.matchAll(/[^\s/]+/g)) {
        const range = document.createRange()
        range.setStart(node, word.index)
        range.setEnd(node, word.index + word[0].length)
        const tops = [...range.getClientRects()].filter((r) => r.width > 0.5).map((r) => r.top)
        count += 1
        if (tops.length > 0 && Math.max(...tops) - Math.min(...tops) > 4) errors.push(`${legend.closest('[data-block]')?.dataset.block} [${lang}] "${word[0]}" gãy giữa từ trong chú giải tranh`)
      }
    }
  }
  return { count, errors: [...new Set(errors)] }
}

/** Runs in the page, on a phone, last: answers and checks every choice question. The mark on the right option adds no line to its text. */
export async function measureRevealedChoices() {
  const errors = []
  let count = 0
  const settle = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  const lines = (option) => {
    // The mark itself is not text of the option
    const mark = option.querySelector('[data-revealed-correct]')
    const tops = []
    const walker = document.createTreeWalker(option, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (mark?.contains(node)) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      tops.push(...[...range.getClientRects()].filter((r) => r.width > 0.5).map((r) => (r.top + r.bottom) / 2))
    }
    return tops.sort((a, b) => a - b).filter((y, i, list) => i === 0 || y - list[i - 1] > 8).length
  }
  const options = [...document.querySelectorAll('[data-page-id] .kgiu-choice-opt[data-choice-option]')].filter((n) => n.getClientRects().length > 0)
  const before = new Map(options.map((option) => [option, lines(option)]))
  const press = async (selector) => {
    for (const button of document.querySelectorAll(selector)) {
      if (button.disabled) continue
      button.click()
      await settle()
    }
  }
  for (const list of new Set(options.map((option) => option.parentElement))) {
    list.querySelector('[data-choice-option]:not([disabled])')?.click()
    await settle()
  }
  await press('[data-page-id] [data-action="check"] button')
  await press('[data-page-id] [data-action="reveal-answers"] button')
  let marked = 0
  for (const [option, was] of before) {
    if (!option.isConnected) continue
    count += 1
    if (option.querySelector('[data-revealed-correct]')) marked += 1
    const now = lines(option)
    if (now !== was) errors.push(`${option.closest('[data-block]')?.dataset.block} lựa chọn ${option.dataset.choiceOption}: chữ ${was} dòng thành ${now} dòng sau khi hiện đáp án`)
  }
  if (options.length > 0 && marked === 0) errors.push(`${options[0].closest('[data-page-id]').dataset.pageId} kiểm bài xong không lựa chọn nào được đánh dấu đúng`)
  return { count, errors: [...new Set(errors)] }
}
