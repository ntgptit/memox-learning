// compare-card-checks.mjs — a KGIU compare table of three columns or more is drawn twice: the printed table, and one card per column for narrow screens.
// Self-contained (runs inside the page, or in jsdom from the kit tests): each card must say what its column of the printed table says, under the same criteria.

export function measureCompareCards() {
  const errors = []
  let count = 0
  const text = (n) => (n?.textContent ?? '').replace(/[\s\u2060]+/g, ' ').trim()
  const isBlank = (value) => !/[\p{L}\p{N}]/u.test(value)

  /** The cell that covers each square, read from rowspan and colspan as a browser lays the table out. */
  const squares = (rows) => {
    const grid = rows.map(() => [])
    rows.forEach((row, r) => {
      let c = 0
      for (const cell of row.cells) {
        while (grid[r][c] !== undefined) c += 1
        for (let y = r; y < Math.min(rows.length, r + cell.rowSpan); y += 1) for (let x = c; x < c + cell.colSpan; x += 1) grid[y][x] = cell
        c += cell.colSpan
      }
    })
    return grid
  }

  for (const stack of document.querySelectorAll('[data-kgiu-compare-stacked]')) {
    const id = stack.closest('[data-block]')?.dataset.block ?? '?'
    const say = (msg) => errors.push(`${id} thẻ so sánh: ${msg}`)
    const table = stack.parentElement.querySelector('table')
    if (!table) { say('không thấy bảng in'); continue }
    const heads = squares([...table.tHead.rows])
    const body = squares([...table.tBodies[0].rows])
    const width = Math.max(...body.map((row) => row.length))
    const headTexts = Array.from({ length: width }, (_, c) => [...new Set(heads.map((row) => row[c]).filter(Boolean))].map(text).filter((t) => t !== ''))
    const isLead = (c) => isBlank(headTexts[c].join('')) || body.every((row) => row[c]?.tagName === 'TH')
    const leads = Array.from({ length: width }, (_, c) => c).filter(isLead)
    const columns = Array.from({ length: width }, (_, c) => c).filter((c) => !isLead(c))
    const cards = [...stack.querySelectorAll('[data-kgiu-compare-stack-col]')]
    count += 1
    if (cards.map((card) => Number(card.dataset.kgiuCompareStackCol) - 1).join() !== columns.join()) {
      say(`thẻ của cột ${cards.map((card) => card.dataset.kgiuCompareStackCol).join()}, bảng in có cột ${columns.map((c) => c + 1).join()}`)
      continue
    }
    cards.forEach((card, idx) => {
      const c = columns[idx]
      const name = headTexts[c].at(-1)
      count += 1
      const cardHead = text(card.querySelector('.kgiu-compare-stack-head'))
      if (!headTexts[c].every((part) => cardHead.includes(part)) || isBlank(cardHead)) say(`tiêu đề thẻ "${cardHead}", cột in "${headTexts[c].join(' / ')}"`)
      const want = []
      body.forEach((row, r) => {
        const cell = row[c]
        if (!cell || (r > 0 && body[r - 1][c] === cell)) return
        const criteria = body.filter((other) => other[c] === cell).flatMap((other) => leads.map((l) => other[l]).filter((lead) => lead && lead !== cell))
        want.push({ value: text(cell), criteria: [...new Set(criteria)].map(text).filter((t) => t !== '') })
      })
      const got = [...card.querySelectorAll('[data-compare-card-entry]')].flatMap((entry) =>
        [...entry.querySelectorAll('[data-compare-card-value]')].map((value) => ({ value: text(value), criteria: [...entry.querySelectorAll('[data-compare-criterion]')].map(text) })),
      )
      if (got.length !== want.length) say(`cột "${name}" có ${got.length} mục, bảng in có ${want.length}`)
      want.forEach((entry, i) => {
        count += 1
        if (got[i]?.value !== entry.value) say(`cột "${name}", mục ${i + 1}: "${got[i]?.value?.slice(0, 40)}", bảng in "${entry.value.slice(0, 40)}"`)
        else if (got[i].criteria.join('|') !== entry.criteria.join('|')) say(`cột "${name}", mục ${i + 1}: tiêu chí "${got[i].criteria.join(' / ')}", bảng in "${entry.criteria.join(' / ')}"`)
      })
    })
    for (const [what, wideSel, cardSel] of [['caption', 'caption', '[data-compare-card-caption]'], ['footnote', '[data-table-footnote]', '[data-table-footnote]']]) {
      const wide = stack.nextElementSibling?.querySelector(wideSel)
      if (wide && text(stack.querySelector(cardSel)) !== text(wide)) say(`${what} "${text(stack.querySelector(cardSel))}", bảng in "${text(wide)}"`)
    }
  }
  return { count, errors }
}
