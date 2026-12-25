// Row misalign (P7 of the M24 home review round 2, docs/process/m24-home-review/r2/README.md): items side by side with the same data-slot (deck cover
// captions, story book captions, any repeated block) must put their matching parts at the same height. The owner's photo: "감정 표현" on one line beside
// "korean_flashcards_TOPIK_II" on two put the count lines a line apart and the "Đã thuộc" bars about 22 px apart.
// collectRowMisalign runs in the page (page.evaluate, self-contained); classifyRowMisalign is pure, so the unit tests cover the rule.
//
// Measure: every visible element with a data-slot is an item; items of one slot are grouped by their nearest common container, then into rows (tops
// within 2 px: a scrolling row, or one line of a grid). In a row of two or more items, the k-th visible child of each item is a matching part; its
// distance from the top of its item is compared across the row, when the k-th children are the same kind of element (an icon before the text
// beside an icon after it is no pair). delta = max − min. Recorded from 1 px for the histogram; reported over 2 px.
// Mode (ROW_MISALIGN_MODES): at the normal text size it fails the row at a phone width (since the round after P7, 0 places left; Lead 2026-12-11)
// and from 1280 px (KH-2 of docs/plans/2026-12-12-remediation-roadmap.md: P7 applies at 1440, the width of --final; M26 26.10 blocked it after a
// whole-site --final run with no row out of line at 1440). Above a phone and under 1280 (768 and 1024, measured only with --widths) it warns. At
// "Lớn" it warns at every width until the owner answers the /decks question (the "Đã thuộc 100%" label on two lines,
// r2/probes-after-p7-p8.md, choice a/b/c pending).
import { appendFileSync } from 'node:fs'

import { deviceOf } from './browser-check.mjs'

/**
 * The mode by where the row was measured, at the normal text size: a phone width (deviceOf, up to 600 px) blocks, a tablet width (601 to 1279 px)
 * warns, a desktop width (from DESKTOP_MIN_WIDTH, 1280) blocks (KH-2). "Lớn" (lg) warns at every width until the owner answers the /decks
 * "Đã thuộc 100%" question.
 */
export const ROW_MISALIGN_MODES = { md: 'block', lg: 'warn', tablet: 'warn', desktop: 'block' }

/** From this width (px) a row out of line blocks again at the normal text size (KH-2: 1440 of --final; 768 and 1024 keep warning). */
export const DESKTOP_MIN_WIDTH = 1280

/** The mode of a row measured at `textSize` (unset is the normal size) and `width` (unset is a phone: the probe's own unit tests). */
export function rowMisalignMode(textSize, width) {
  if (textSize === 'lg') return ROW_MISALIGN_MODES.lg
  if (width === undefined || deviceOf(width) === 'phone') return ROW_MISALIGN_MODES.md
  return width >= DESKTOP_MIN_WIDTH ? ROW_MISALIGN_MODES.desktop : ROW_MISALIGN_MODES.tablet
}
/** Matching parts further apart than this (px) are out of line. */
export const ROW_MISALIGN_MAX = 2

/** Runs in the page: [{ slot, part, index, items, delta, texts }] for every matching part at least 1 px out of line. Self-contained. */
export function collectRowMisalign() {
  const TOP_TOLERANCE = 2
  const visible = (element) => {
    const box = element.getBoundingClientRect()
    if (box.width === 0 || box.height === 0) return false
    const style = getComputedStyle(element)
    return style.visibility !== 'hidden' && style.display !== 'none'
  }
  const shownChildren = (element) => [...element.children].filter((child) => visible(child) && child.getAttribute('aria-hidden') !== 'true' && !['SCRIPT', 'STYLE', 'TEMPLATE'].includes(child.tagName))
  const items = [...document.querySelectorAll('[data-slot]')].filter((element) => visible(element) && !element.closest('[data-chrome], [aria-hidden="true"]') && shownChildren(element).length >= 2)
  const bySlot = new Map()
  for (const item of items) {
    const slot = item.getAttribute('data-slot')
    if (!bySlot.has(slot)) bySlot.set(slot, [])
    bySlot.get(slot).push(item)
  }
  const out = []
  for (const [slot, list] of bySlot) {
    if (list.length < 2) continue
    // The container of an item: its nearest ancestor that holds another item of the slot.
    const groups = new Map()
    for (const item of list) {
      let container = item.parentElement
      while (container !== null && !list.some((other) => other !== item && container.contains(other))) container = container.parentElement
      if (container === null) continue
      if (!groups.has(container)) groups.set(container, [])
      groups.get(container).push(item)
    }
    for (const [container, members] of groups) {
      const sorted = members.map((item) => ({ item, top: item.getBoundingClientRect().top })).sort((a, b) => a.top - b.top || a.item.getBoundingClientRect().left - b.item.getBoundingClientRect().left)
      const rows = []
      for (const member of sorted) {
        const row = rows.at(-1)
        if (row !== undefined && Math.abs(member.top - row[0].top) <= TOP_TOLERANCE) row.push(member)
        else rows.push([member])
      }
      const part = container.closest('[data-part]')?.getAttribute('data-part') ?? ''
      for (const row of rows) {
        if (row.length < 2) continue
        const children = row.map(({ item, top }) => shownChildren(item).map((child) => ({ kind: child.tagName, offset: child.getBoundingClientRect().top - top, text: (child.innerText ?? child.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 24) })))
        const depth = Math.min(...children.map((list) => list.length))
        for (let index = 0; index < depth; index += 1) {
          const at = children.map((list) => list[index])
          // Matching parts are the same kind of element at the same place: an icon before the text beside an icon after it is not a pair (R2-0).
          if (at.some((child) => child.kind !== at[0].kind)) continue
          const low = at.reduce((a, b) => (b.offset < a.offset ? b : a))
          const high = at.reduce((a, b) => (b.offset > a.offset ? b : a))
          const delta = Math.round(high.offset - low.offset)
          if (delta >= 1) out.push({ slot, part, index, items: row.length, delta, texts: [low.text, high.text] })
        }
      }
    }
  }
  return out
}

/** The parts of one row against the rule: { over, all }, largest first. Pure. */
export function classifyRowMisalign(entries) {
  const all = [...(entries ?? [])].sort((a, b) => b.delta - a.delta)
  return { over: all.filter((entry) => entry.delta > ROW_MISALIGN_MAX), all }
}

const describe = (entry) => `part ${entry.index + 1} of ${entry.items} items ${entry.delta} px apart at ${entry.part || '(no data-part)'} ("${entry.texts[0]}" / "${entry.texts[1]}")`

/** One line a slot: the worst part of each row of that slot is enough to find it. */
function lines(over, note) {
  const slots = [...new Set(over.map((entry) => entry.slot))]
  return slots.map((slot) => {
    const ofSlot = over.filter((entry) => entry.slot === slot)
    const rows = new Set(ofSlot.map((entry) => `${entry.part}|${entry.items}|${entry.texts.join('|')}`)).size
    return `${rows} row(s) of ${slot} with parts out of line (P7, ${note}): ${ofSlot.slice(0, 2).map(describe).join('; ')}`
  })
}

export function rowMisalignFailures(row, mode = rowMisalignMode(row.rowMisalignTextSize, row.width)) {
  const over = row.rowMisalign ?? []
  return mode !== 'block' || over.length === 0 ? [] : lines(over, 'block')
}

export function rowMisalignWarnings(row, mode = rowMisalignMode(row.rowMisalignTextSize, row.width)) {
  const over = row.rowMisalign ?? []
  return mode === 'block' || over.length === 0 ? [] : lines(over, 'warning')
}

/** Measures the open page; with VERIFY_R2_LOG set it appends every part of 1 px or more to that JSONL file for the distribution. */
export async function measureRowMisalign(page, where, log = process.env.VERIFY_R2_LOG) {
  const { over, all } = classifyRowMisalign(await page.evaluate(collectRowMisalign))
  if (log && all.length > 0) appendFileSync(log, all.map((entry) => JSON.stringify({ probe: 'row-misalign', ...where, ...entry })).join('\n') + '\n')
  return { rowMisalign: over, rowMisalignTextSize: where.textSize ?? '' }
}
