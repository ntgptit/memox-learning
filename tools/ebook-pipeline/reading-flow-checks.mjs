// reading-flow-checks.mjs — reading-order and line-flow rules of the KGIU kit, measured in the page:
// printed line breaks ("\n" in any displayed field), landing on a page, picture columns, example columns (K62),
// row heads of one colour, lesson bands that do not cover the block above, framed text size, model picture alt (K65).
import { stripInlineMarkup } from './check-visible-text.mjs'

/** Never drawn as running text, or drawn only after grading or opening an answer. */
const NOT_DRAWN = new Set([
  'alt', 'modelAlt', 'acceptedAnswers', 'referenceAnswer', 'sampleAnswer', 'sampleAnswers', 'correction', 'explanation',
  'transcriptFallback', 'fallbackText', 'evidence', 'note', 'romanization',
])

const squash = (raw) => stripInlineMarkup(raw).replace(/\s+/g, '')
const EDGE = 10

function breaksOf(raw) {
  const parts = raw.split('\n')
  return parts.slice(1).map((part, idx) => ({ before: squash(parts[idx]).slice(-EDGE), after: squash(part).slice(0, EDGE) }))
}

/** One sentence as it stands on the page: \u0001 is an answer field, between its label and its hint. */
function sentenceOf(segments) {
  return segments
    .map((s) => {
      if (s.kind === 'text') return s.text ?? ''
      const answer = s.given === true ? (s.acceptedAnswers?.[0] ?? '') : '\u0001'
      return `${s.label ?? ''}${answer}${s.hint ?? ''}`
    })
    .join('')
}

/** Every printed line break of the document, by page. */
export function extractLineBreaks(doc) {
  const out = []
  for (const page of doc.pages ?? []) {
    const walk = (node, at, drill) => {
      if (typeof node === 'string') {
        if (node.includes('\n')) for (const b of breaksOf(node)) if (b.before || b.after) out.push({ pageId: page.pageId, at, drill, ...b })
        return
      }
      if (Array.isArray(node)) return node.forEach((v, i) => walk(v, `${at}[${i}]`, at.endsWith('cuePairs') ? i : drill))
      if (!node || typeof node !== 'object') return
      if (Array.isArray(node.segments)) walk(sentenceOf(node.segments), `${at}.segments`, drill)
      for (const [key, value] of Object.entries(node)) if (key !== 'segments' && !NOT_DRAWN.has(key) && !/(Id|Ids|Key)$/.test(key)) walk(value, `${at}.${key}`, drill)
    }
    for (const block of page.blocks ?? []) walk(block.payload, block.blockId)
  }
  return out
}

/** Runs in the page. Clicks a cue row before it looks for that row's sample lines. */
export async function measureLineBreaks(breaks) {
  const errors = []
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  const readPage = (pageId) => {
    const root = document.querySelector(`[data-page-id="${pageId}"]`)
    const chars = []
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (n.nodeType === 1) {
        if (/^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName)) chars.push({ ch: '\u0001', node: n })
        continue
      }
      if (n.parentElement.closest('.sr-only, style, script, svg, figcaption [lang]:not([lang="ko"])')) continue
      for (let i = 0; i < n.data.length; i += 1) if (!/[\s\u2060\u200b-\u200d]/.test(n.data[i])) chars.push({ ch: n.data[i], node: n, i })
    }
    return { chars, text: chars.map((c) => c.ch).join('') }
  }
  const rectOf = (c) => {
    if (c === undefined) return null
    if (c.i === undefined) return c.node.getBoundingClientRect()
    const range = document.createRange()
    range.setStart(c.node, c.i)
    range.setEnd(c.node, c.i + 1)
    return range.getClientRects()[0] ?? null
  }
  const cache = new Map()
  for (const b of breaks) {
    let page
    if (b.drill !== undefined) {
      const block = document.querySelector(`[data-block="${b.at.split('.')[0]}"]`)
      const row = block?.querySelectorAll('.kgiu-drill-row')[b.drill]
      if (row && row.getAttribute('aria-pressed') !== 'true') row.click()
      await frame()
      page = readPage(b.pageId)
    } else {
      if (!cache.has(b.pageId)) cache.set(b.pageId, readPage(b.pageId))
      page = cache.get(b.pageId)
    }
    const needle = b.before + b.after
    let from = 0
    let seen = 0
    let bad = 0
    for (;;) {
      const at = page.text.indexOf(needle, from)
      if (at < 0) break
      from = at + 1
      const cut = at + b.before.length
      const prev = rectOf(page.chars[cut - 1])
      const next = rectOf(page.chars[cut])
      if (!prev || !next || next.height === 0 || prev.height === 0) continue
      seen += 1
      if (next.top < prev.top + Math.min(prev.height, next.height) * 0.5) bad += 1
    }
    if (seen === 0) errors.push(`${b.at}: không thấy chỗ xuống dòng "${b.before}⏎${b.after}"`)
    else if (bad > 0) errors.push(`${b.at}: "${b.before}⏎${b.after}" chạy liền một dòng`)
  }
  return { count: breaks.length, errors }
}

/** Runs in the page: jumping to a page stops at its top the first time. */
export async function measureLanding() {
  const errors = []
  const pages = [...document.querySelectorAll('[data-page-id]')]
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  for (const page of [pages[pages.length >> 1], pages[Math.max(0, pages.length - 3)]]) {
    window.scrollTo(0, 0)
    await frame()
    page.scrollIntoView({ block: 'start' })
    await new Promise((r) => setTimeout(r, 200))
    const max = document.documentElement.scrollHeight - window.innerHeight
    const off = Math.round(page.getBoundingClientRect().top)
    if (Math.abs(off) > 2 && window.scrollY < max - 2) errors.push(`nhảy tới ${page.dataset.pageLabel}: lệch ${off}px`)
  }
  window.scrollTo(0, 0)
  return { count: 2, errors }
}

export function extractReadingChecks(doc) {
  const columns = []
  const modelAlts = []
  for (const page of doc.pages ?? []) {
    for (const block of page.blocks ?? []) {
      const lines = block.kind === 'example-box' ? (block.payload.lines ?? []).filter((l) => l.role !== 'caption') : []
      if (lines.some((l) => l.column)) columns.push({ id: block.blockId, sizes: [1, 2, 3].map((n) => lines.filter((l) => l.column === n).length).filter(Boolean) })
      if (block.kind === 'speaking-drill' && block.payload.modelAlt) modelAlts.push({ id: block.blockId, alt: stripInlineMarkup(block.payload.modelAlt) })
    }
  }
  return { columns, modelAlts }
}

/** Runs in the page. */
export function measureReadingFlow({ columns, modelAlts, vw }) {
  const errors = []
  let count = 0
  const rect = (n) => n.getBoundingClientRect()
  const css = (n) => getComputedStyle(n)
  const idOf = (n) => n.closest('[data-block]')?.dataset.block ?? n.closest('[data-page-id]')?.dataset.pageLabel
  const check = (node, ok, say) => {
    count += 1
    if (!ok) errors.push(`${idOf(node)}: ${typeof say === 'function' ? say() : say}`)
  }
  const wide = vw >= 640
  if (wide) {
    for (const col of document.querySelectorAll('.kgiu-item-media-col')) {
      const pic = col.querySelector('[data-media-size]')
      if (pic) check(col, rect(col).width - rect(pic).width < 2, () => `cột tranh ${Math.round(rect(col).width)}px, tranh ${Math.round(rect(pic).width)}px`)
    }
  }
  for (const band of document.querySelectorAll('[data-kgiu-lesson-band]')) {
    const above = band.closest('[data-block]')?.previousElementSibling
    if (above) check(band, rect(band).top >= rect(above).bottom, () => `dải tiêu đề che khối trên ${Math.round(rect(above).bottom - rect(band).top)}px`)
  }
  for (const table of document.querySelectorAll('[data-kgiu-table="rule"] table')) {
    const byCol = new Map()
    for (const th of table.querySelectorAll('tbody th[data-row-header]:not([data-cell-tone])')) {
      if (rect(th).width === 0) continue
      const key = th.dataset.rowHeaderCol ?? '0'
      byCol.set(key, new Set([...(byCol.get(key) ?? []), css(th).backgroundColor]))
    }
    for (const colours of byCol.values()) check(table, colours.size === 1, () => `đầu hàng cùng cột có ${colours.size} màu nền`)
  }
  for (const page of document.querySelectorAll('[data-page-id]')) {
    const framed = [...page.querySelectorAll('.kgiu-choice-stem:not(:empty), [data-choice-dialogue-stem], .kgiu-item-source-text, .kgiu-passage-box, [data-slot="artifact-surface"] :is(p:not(.eb-muted-ink), [data-artifact-line-text])')]
    const option = page.querySelector('.kgiu-choice-opt, .eb-f-item')
    if (!option) continue
    for (const f of framed) check(f, parseFloat(css(f).fontSize) >= parseFloat(css(option).fontSize) - 0.1, () => `chữ trong khung ${css(f).fontSize}, chữ câu ${css(option).fontSize}`)
  }
  for (const given of document.querySelectorAll('[data-given]')) {
    const marks = given.querySelectorAll('.eb-given-answer').length
    if (marks > 0) check(given, marks === 1, `câu mẫu có ${marks} đoạn gạch chân rời`)
  }
  for (const corner of document.querySelectorAll('[data-kgiu-corner="empty"] thead')) {
    const [groups, heads] = corner.rows
    const grey = new Set([...groups.cells].map((c) => css(c).backgroundColor))
    check(corner, grey.size === 1 && !grey.has(css(heads.cells[0]).backgroundColor), 'bảng có ô góc trống: hàng nhóm phải một màu và khác hàng tên cột')
  }
  for (const x of modelAlts) {
    const img = document.querySelector(`[data-block="${x.id}"] .kgiu-drill-model [data-media-slot]`)
    const got = img?.getAttribute('alt') ?? img?.getAttribute('aria-label')
    count += 1
    if (got !== x.alt) errors.push(`${x.id} modelAlt: ảnh đọc là "${got}"`)
  }
  for (const x of columns) {
    count += 1
    const cols = [...document.querySelectorAll(`[data-block="${x.id}"] [data-example-column]`)]
    const sizes = cols.map((c) => c.querySelectorAll('.eb-example-line').length)
    if (sizes.join() !== x.sizes.join()) {
      errors.push(`${x.id} column: cần các cột ${x.sizes.join('/')} dòng, vẽ ${sizes.join('/') || 'không có cột'}`)
      continue
    }
    for (let i = 1; i < cols.length; i += 1) {
      const a = rect(cols[i - 1])
      const b = rect(cols[i])
      const ok = wide ? Math.abs(a.top - b.top) < 2 && b.left >= a.right - 1 : b.top >= a.bottom - 1
      if (!ok) errors.push(`${x.id} column: cột ${i + 1} đặt sai chỗ ở ${vw}px`)
    }
  }
  return { count, errors }
}
