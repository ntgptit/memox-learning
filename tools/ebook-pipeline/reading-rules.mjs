// Reading rules: misalignments a reader sees that the 8px grid rules of scripts/verify-screen-grid.mjs do not measure (they compare edges of one surface).
// Shared by the component guard (packages/ebook-templates/tests/layout/layout-check.mjs, run by `pnpm gate`, no backend) and grid-ebook.mjs (published chapters).
//
//   squashed-cell   a table cell so narrow that its text runs down in a column of 5+ lines
//   table-scroll    a table that has to be swiped sideways: on a narrow screen it must change shape instead (cards per row, fixed calendar)
//   choice-indent   answer buttons under a question that do not start where the question text starts
//   figure-row      picture frames side by side with different heights
//   number-thumb    an item number that is not level with the thumbnail beside it
//   group-number    a group number that is not level with the first line of the framed text beside it
//   number-inset    an item number that does not start on the left edge of its row
//   caption-repeat  a caption that prints its marker twice ("ⓐ · ⓐ …")
//   pill-wrap       a fully rounded label whose text runs over two or more lines: a pill holds one short line, a long title is a heading
//   ending-split    a line that breaks between the dash of a grammar ending and the ending ("-" / "은가 보다")
export const READING_RULES = ['squashed-cell', 'table-scroll', 'choice-indent', 'figure-row', 'number-thumb', 'group-number', 'number-inset', 'caption-repeat', 'pill-wrap', 'ending-split']

/** Runs in the page (page.evaluate): self-contained, reads the DOM only. Returns [{ rule, page, delta, text }]. */
export function collectReadingReport() {
  const found = []
  const round = (value) => Math.round(value * 10) / 10
  const visible = (el) => {
    const rect = el.getBoundingClientRect()
    return rect.width > 1 && rect.height > 1 && !el.closest('.sr-only')
  }
  const all = (selector) => [...document.querySelectorAll('[data-page-id]')].flatMap((page) => [...page.querySelectorAll(selector)]).filter(visible)
  const firstLine = (el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent.trim() || !visible(node.parentElement)) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      const rect = [...range.getClientRects()].find((line) => line.width > 0.5)
      if (rect) return rect
    }
    return null
  }
  const middle = (rect) => (rect.top + rect.bottom) / 2
  const add = (rule, el, delta) =>
    found.push({ rule, page: el.closest('[data-page-id]').dataset.pageId, delta: round(delta), text: el.textContent.replace(/\s+/g, ' ').trim().slice(0, 40) })

  for (const cell of all('td, th')) {
    const style = getComputedStyle(cell)
    const width = cell.getBoundingClientRect().width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    if (width >= 56 || cell.textContent.trim().length < 8) continue
    const range = document.createRange()
    range.selectNodeContents(cell)
    const lines = new Set([...range.getClientRects()].map((line) => Math.round(line.top))).size
    if (lines >= 5) add('squashed-cell', cell, lines)
  }

  for (const table of all('table')) {
    let frame = table.parentElement
    while (frame && !['auto', 'scroll'].includes(getComputedStyle(frame).overflowX)) frame = frame.parentElement
    if (!frame) continue
    const overflow = frame.scrollWidth - frame.clientWidth
    if (overflow > 1) add('table-scroll', table, overflow)
  }

  for (const item of all('[data-choice-layout="binary-compact"]')) {
    const question = item.querySelector('[data-numbered-row]')?.children[1]
    const button = item.querySelector('button[aria-pressed], [data-choice-selected], button')
    const text = question && firstLine(question)
    if (!text || !button) continue
    const rect = button.getBoundingClientRect()
    const thumb = question.querySelector('img, svg')?.getBoundingClientRect()
    const start = thumb && thumb.width > 0 && thumb.bottom <= rect.top ? Math.min(text.left, thumb.left) : text.left
    if (rect.top >= text.bottom - 1 && Math.abs(start - rect.left) > 2) add('choice-indent', item, start - rect.left)
  }

  for (const parent of all('*')) {
    const figures = [...parent.children]
      .flatMap((child) => (child.matches('figure') ? [child] : child.children.length === 1 && child.firstElementChild.matches('figure') ? [child.firstElementChild] : []))
      .filter(visible)
    for (let i = 1; i < figures.length; i++) {
      const left = figures[i - 1].getBoundingClientRect()
      const right = figures[i].getBoundingClientRect()
      const sameRow = Math.abs(left.top - right.top) <= 1 && right.left >= left.right - 1
      if (sameRow && Math.abs(left.height - right.height) >= 2) add('figure-row', figures[i], Math.abs(left.height - right.height))
    }
  }

  for (const row of all('[data-numbered-row]')) {
    const holder = row.firstElementChild
    const number = holder && firstLine(holder)
    if (!number) continue
    const badge = [holder, ...holder.querySelectorAll('*')].some((el) => !['rgba(0, 0, 0, 0)', 'transparent'].includes(getComputedStyle(el).backgroundColor))
    const inset = number.left - row.getBoundingClientRect().left
    if (!badge && Math.abs(inset) > 1) add('number-inset', row, inset)
    const thumb = row.children[1]?.querySelector('img')
    if (!thumb) continue
    const rect = thumb.getBoundingClientRect()
    if (rect.height <= 48 && rect.top <= number.bottom && Math.abs(middle(number) - middle(rect)) > 4) add('number-thumb', row, middle(number) - middle(rect))
  }

  for (const holder of all('[data-item-group-number]')) {
    const stimulus = holder.nextElementSibling
    const number = firstLine(holder)
    const text = stimulus && firstLine(stimulus)
    if (!number || !text || stimulus.querySelector('img, .eb-image-placeholder')) continue
    if (Math.abs(middle(number) - middle(text)) > 4) add('group-number', holder.parentElement, middle(text) - middle(number))
  }

  for (const caption of all('figcaption')) {
    if (/^([ⓐ-ⓩ①-⑳])\s*·\s*\1/u.test(caption.textContent.trim())) add('caption-repeat', caption, 1)
  }

  const textNodes = (el) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    const nodes = []
    for (let node = walker.nextNode(); node; node = walker.nextNode()) if (node.textContent.trim() && visible(node.parentElement)) nodes.push(node)
    return nodes
  }
  const rectsOf = (node, start, end) => {
    const range = document.createRange()
    range.setStart(node, start)
    range.setEnd(node, end)
    return [...range.getClientRects()].filter((rect) => rect.width > 0.5)
  }

  for (const pill of all('*')) {
    const style = getComputedStyle(pill)
    const box = pill.getBoundingClientRect()
    const drawn = !['rgba(0, 0, 0, 0)', 'transparent'].includes(style.backgroundColor) || parseFloat(style.borderTopWidth) > 0
    if (!drawn || style.borderTopLeftRadius.includes('%') || parseFloat(style.borderTopLeftRadius) < box.height / 2) continue
    const rects = textNodes(pill).flatMap((node) => rectsOf(node, 0, node.length)).sort((a, b) => a.top - b.top)
    let lines = 0
    let bottom = -Infinity
    for (const rect of rects) {
      if (rect.top >= bottom - 2) lines += 1
      bottom = Math.max(bottom, rect.bottom)
    }
    if (lines >= 2) add('pill-wrap', pill, lines)
  }

  for (const page of document.querySelectorAll('[data-page-id]')) {
    for (const node of textNodes(page)) {
      for (const match of node.textContent.matchAll(/(?<![^\s/(·])[-–](?=[가-힣ㄱ-ㅎㅏ-ㅣ(])/gu)) {
        const dash = rectsOf(node, match.index, match.index + 1)[0]
        const ending = rectsOf(node, match.index + 1, match.index + 2)[0]
        if (dash && ending && ending.top >= dash.bottom - 2) add('ending-split', node.parentElement, ending.top - dash.top)
      }
    }
  }
  return found
}
