#!/usr/bin/env node
// Dead space (M24 P1, docs/process/m24-home-review/README.md): an empty vertical run inside a block that nothing fills, measured by verify-screen at every
// checked width. The owner's photo showed about 300 px under the hero's "Làm tiếp" (every slide shares one grid cell, so a shorter slide leaves a hole).
// collectDeadSpace runs in the page (page.evaluate, self-contained) and returns raw measures; classifyDeadSpace is pure, so the unit tests cover the rules.
//
// What it measures, in every visible element with at least one visible child (html, body, the app root, svg, aria-hidden and invisible subtrees and
// fixed or absolute boxes left out; nothing inside an object (data-object), a chart or an aria-hidden subtree is measured, but such a child fills its
// parent like any other; located by the nearest data-part):
//   bottom   from the lowest child's border box to the element's content-box bottom (padding is designed rhythm, not dead space);
//   between  from one child's bottom (the lowest so far) to the next child's top, children sorted by top (side-by-side children overlap: no gap);
//   beside   a bottom run of a column stretched to a taller column beside it (a grid or flex row): recorded for the histogram, not reported, because the
//            hole comes from balancing two columns, not from a block with nothing to fill it (the owner settles it with the limit);
//   tail     a bottom run with nothing of the page below it (a short page whose frame grows to the screen): recorded, not reported.
// Not dead space: an element marked data-allow-space (a hole left on purpose), a scroll container (its content scrolls), an element whose height is its
// min-height (a min-h-svh filler that holds the page to the screen).
// Mode: DEAD_SPACE_MODE 'block' fails the row (the first run warned; the limits were settled from its distribution, see DEAD_SPACE_LIMIT); 'warn'
// only prints.
//   node scripts/verify-screen-dead-space.mjs --histogram <file.jsonl>   the distribution of a run made with VERIFY_DEAD_SPACE_LOG=<file.jsonl>
import { appendFileSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const DEAD_SPACE_MODE = 'block'
/**
 * Limits (px): a bottom or between run above this is dead space. Lead chốt theo phân bố trước khi sửa, chủ dự án 2026-12-11 cho Lead tự chốt
 * ngưỡng: 96 px (điện thoại) và 128 px (máy tính) cho bottom/between; beside và tail chỉ ghi log (cột cao bằng nhau trong một hàng lưới là chủ ý căn
 * hàng; trang ngắn thì đuôi trống là bình thường). Không hạ ngưỡng để số lỗi về 0; một chỗ cố ý để trống gắn data-allow-space kèm lý do.
 */
export const DEAD_SPACE_LIMIT = { phone: 96, desktop: 128 }
/** Runs under this are never recorded (normal gaps), so the log stays small. */
export const DEAD_SPACE_FLOOR = 32
/** Histogram buckets (px, lower bounds). */
export const BUCKETS = [32, 48, 64, 96, 128, 192, 256, 384]

const limitFor = (width) => (width <= 600 ? DEAD_SPACE_LIMIT.phone : DEAD_SPACE_LIMIT.desktop)

/** Runs in the page: [{ kind, px, part, tag, text, box }] for every run of at least `floor` px. Self-contained. */
export function collectDeadSpace(floor = 32) {
  const out = []
  const skipTag = new Set(['HTML', 'BODY', 'HEAD', 'SCRIPT', 'STYLE', 'svg', 'SVG', 'NOSCRIPT', 'TEMPLATE'])
  // Drawn, not laid out: a child that is not shown, or an element in a tool overlay. An aria-hidden child is still on the screen, so it fills space.
  const hidden = (element, style) => style.display === 'none' || style.visibility === 'hidden' || element.closest('#__verify_probe, #__grid_overlay') !== null
  // Never measured inside: an object (data-object: a drawn card, sheet, cover, ticket), a chart, an aria-hidden or inert subtree (a hidden slide).
  const drawn = (element) => element.closest('[data-object], [data-slot="chart"], [aria-hidden="true"], [inert]') !== null
  const visibleRect = (rect) => rect.width > 0.5 && rect.height > 0.5
  const partOf = (element) => {
    const owner = element.closest('[data-part]')
    if (owner === null) return `${element.tagName.toLowerCase()}`
    return owner === element ? owner.getAttribute('data-part') : `${owner.getAttribute('data-part')} > ${element.tagName.toLowerCase()}`
  }
  /** The boxes a child draws in flow: its own box, or its children's when it is display: contents; text runs by Range. */
  const childBoxes = (parent) => {
    const boxes = []
    for (const node of parent.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        if (node.textContent.trim() === '') continue
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const rect of range.getClientRects()) if (visibleRect(rect)) boxes.push({ top: rect.top, bottom: rect.bottom })
        continue
      }
      if (node.nodeType !== Node.ELEMENT_NODE) continue
      const style = getComputedStyle(node)
      if (hidden(node, style)) continue
      if (style.position === 'absolute' || style.position === 'fixed') continue
      if (style.display === 'contents') {
        boxes.push(...childBoxes(node))
        continue
      }
      const rect = node.getBoundingClientRect()
      if (visibleRect(rect)) boxes.push({ top: rect.top, bottom: rect.bottom })
    }
    return boxes
  }
  /** A grid item or flex-row item with a sibling side by side (their heights overlap): its height is the row's, set by the taller column. */
  const besideTaller = (element, rect) => {
    const parent = element.parentElement
    if (parent === null) return false
    const layout = getComputedStyle(parent)
    const row = layout.display.includes('grid') || (layout.display.includes('flex') && !layout.flexDirection.startsWith('column'))
    if (!row) return false
    return [...parent.children].some((sibling) => {
      if (sibling === element) return false
      const box = sibling.getBoundingClientRect()
      return box.width > 0.5 && box.height > 0.5 && box.top < rect.bottom - 1 && box.bottom > rect.top + 1 && (box.right <= rect.left + 1 || box.left >= rect.right - 1)
    })
  }
  /** In a fixed or sticky bar (the tab bar, a top bar): the bar or one of its ancestors is fixed or sticky. */
  const inBar = (node) => {
    for (let at = node; at !== null && at !== document.body; at = at.parentElement) {
      const position = getComputedStyle(at).position
      if (position === 'fixed' || position === 'sticky') return true
    }
    return false
  }
  /** Nothing of the page (outside this element, its ancestors, fixed and sticky bars) starts at or below `y`: the run is the page's tail. */
  const nothingBelow = (element, y) => {
    for (const other of document.querySelectorAll('body *')) {
      if (other === element || element.contains(other) || other.contains(element)) continue
      const style = getComputedStyle(other)
      if (hidden(other, style) || inBar(other)) continue
      const box = other.getBoundingClientRect()
      if (box.width > 0.5 && box.height > 0.5 && box.top >= y - 1) return false
    }
    return true
  }
  const root = document.getElementById('root') ?? document.body
  for (const element of document.querySelectorAll('body *')) {
    if (skipTag.has(element.tagName) || element === root || element.closest('svg') !== null) continue
    const style = getComputedStyle(element)
    if (hidden(element, style) || drawn(element) || style.position === 'fixed' || style.display === 'inline' || style.display === 'contents') continue
    if (element.hasAttribute('data-allow-space')) continue
    if (/(auto|scroll)/.test(style.overflowY)) continue
    const rect = element.getBoundingClientRect()
    if (!visibleRect(rect)) continue
    const boxes = childBoxes(element).sort((a, b) => a.top - b.top)
    if (boxes.length === 0) continue
    const record = (kind, px, top) => {
      if (px < floor) return
      const text = (element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 48)
      out.push({ kind, px: Math.round(px), part: partOf(element), tag: element.tagName.toLowerCase(), text, box: { x: Math.round(rect.left), y: Math.round(top + window.scrollY), width: Math.round(rect.width), height: Math.round(px) } })
    }
    let lowest = boxes[0].bottom
    for (const box of boxes.slice(1)) {
      if (box.top - lowest >= floor) record('between', box.top - lowest, lowest)
      lowest = Math.max(lowest, box.bottom)
    }
    const minHeight = Number.parseFloat(style.minHeight) || 0
    if (minHeight > 0 && Math.abs(rect.height - minHeight) < 1) continue
    const inner = rect.bottom - (Number.parseFloat(style.borderBottomWidth) || 0) - (Number.parseFloat(style.paddingBottom) || 0)
    if (inner - lowest < floor) continue
    record(besideTaller(element, rect) ? 'beside' : nothingBelow(element, inner) ? 'tail' : 'bottom', inner - lowest, lowest)
  }
  return out
}

/** The raw runs of one row against the limit: { over, all }. `over` is what the row reports; `all` feeds the histogram. Pure. */
export function classifyDeadSpace(entries, width, limit = limitFor(width)) {
  const all = [...entries].sort((a, b) => b.px - a.px)
  return { over: all.filter((entry) => (entry.kind === 'bottom' || entry.kind === 'between') && entry.px > limit), all }
}

const describe = (entry) => `${entry.kind} ${entry.px} px at ${entry.part}${entry.text === '' ? '' : ` ("${entry.text.slice(0, 32)}")`}`

/** The row's dead space as failures (mode 'block') or warnings (mode 'warn'), worded for the report. */
export function deadSpaceFailures(row, mode = DEAD_SPACE_MODE) {
  const over = row.deadSpace ?? []
  return mode !== 'block' || over.length === 0 ? [] : [`${over.length} dead space run(s) over ${limitFor(row.width)} px: ${over.slice(0, 3).map(describe).join('; ')}`]
}

export function deadSpaceWarnings(row, mode = DEAD_SPACE_MODE) {
  const over = row.deadSpace ?? []
  return mode === 'block' || over.length === 0 ? [] : [`${over.length} dead space run(s) over ${limitFor(row.width)} px (warning until the owner sets the limit): ${over.slice(0, 3).map(describe).join('; ')}`]
}

/**
 * Measures the open page and returns what the row keeps; with VERIFY_DEAD_SPACE_LOG set it also appends every run of the row to that JSONL file for
 * the histogram. `page` is a Playwright page.
 */
export async function measureDeadSpace(page, where, log = process.env.VERIFY_DEAD_SPACE_LOG) {
  const { over, all } = classifyDeadSpace(await page.evaluate(collectDeadSpace, DEAD_SPACE_FLOOR), where.width)
  if (log) appendFileSync(log, all.map((entry) => JSON.stringify({ ...where, ...entry })).join('\n') + (all.length > 0 ? '\n' : ''))
  return { deadSpace: over }
}

/** The distribution of logged runs: per width, counts by bucket, and the largest runs. Pure. */
export function histogram(entries, top = 20) {
  const widths = [...new Set(entries.map((entry) => entry.width))].sort((a, b) => a - b)
  const byWidth = widths.map((width) => {
    const runs = entries.filter((entry) => entry.width === width)
    const buckets = BUCKETS.map((low, index) => ({ low, high: BUCKETS[index + 1] ?? null, count: runs.filter((entry) => entry.px >= low && (BUCKETS[index + 1] === undefined || entry.px < BUCKETS[index + 1])).length }))
    return { width, runs: runs.length, buckets }
  })
  const seen = new Set()
  const largest = [...entries].sort((a, b) => b.px - a.px).filter((entry) => {
    const key = `${entry.route}|${entry.width}|${entry.state}|${entry.part}|${entry.kind}|${entry.px}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  }).slice(0, top)
  return { byWidth, largest }
}

function main(argv) {
  const at = argv.indexOf('--histogram')
  if (at === -1 || argv[at + 1] === undefined) {
    console.error('usage: node scripts/verify-screen-dead-space.mjs --histogram <file.jsonl> [--width 360] [--top 20]')
    return 2
  }
  const widthAt = argv.indexOf('--width')
  const topAt = argv.indexOf('--top')
  let entries = readFileSync(argv[at + 1], 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line))
  if (widthAt !== -1) entries = entries.filter((entry) => entry.width === Number(argv[widthAt + 1]))
  const { byWidth, largest } = histogram(entries, topAt === -1 ? 20 : Number(argv[topAt + 1]))
  for (const row of byWidth) {
    console.log(`width ${row.width}: ${row.runs} run(s) of ${DEAD_SPACE_FLOOR} px or more`)
    for (const bucket of row.buckets) console.log(`  ${String(bucket.low).padStart(4)}–${bucket.high === null ? '   ' : String(bucket.high - 1).padStart(3)} px  ${String(bucket.count).padStart(5)}`)
  }
  console.log(`largest ${largest.length}:`)
  for (const entry of largest) console.log(`  ${String(entry.px).padStart(4)} px  ${entry.kind.padEnd(7)}  ${entry.width} ${entry.mode} ${entry.state || '-'}  ${entry.route}  ${entry.part}${entry.text ? `  "${entry.text.slice(0, 40)}"` : ''}`)
  return 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)))
