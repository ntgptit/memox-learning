// Optical alignment (owner 2026-12-23): two faults of a few px that the grid, geometry and row-misalign probes do not measure.
//   baseline  two one-line texts side by side in one parent share neither their baseline nor their centre line
//   padding   a painted box whose left and right padding differ although nothing (icon, control) explains it
// collectOptical runs in the page (page.evaluate, self-contained). Both rules report from 1.5 px to under 8 px: less is rounding, more is a layout
// chosen on purpose (the same window as the near misses of verify-screen-geometry.mjs).
import { appendFileSync } from 'node:fs'

/** 'warn' prints, 'block' fails the row. Blocking changes when every screen is done, so it waits for the owner (docs/runbooks/verify-screen.md, "optical"). */
export const OPTICAL_MODE = 'warn'

/** Runs in the page: [{ rule, delta, part, a, b }], b empty for padding. Self-contained. */
export function collectOptical() {
  const MIN = 1.5
  const MAX = 8
  const EDGE = 2
  const END_ITEM = 'svg, img, button, a, input, select, [role="button"], [data-slot="avatar"], [data-slot="badge"]'
  const r1 = (value) => Math.round(value * 10) / 10
  const near = (delta) => delta >= MIN && delta < MAX
  const clear = (colour) => /^(transparent|rgba\(.*,\s*0\)|(oklab|oklch|color)\(.*\/\s*0\))$/.test(colour)
  const label = (element) => `${element.tagName.toLowerCase()} "${(element.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 24)}"`
  const part = (element) => element.closest('[data-part]')?.getAttribute('data-part') ?? ''
  const tiltedCache = new Map()
  const tilted = (element) => {
    if (!element || element === document.body) return false
    if (tiltedCache.has(element)) return tiltedCache.get(element)
    const style = getComputedStyle(element)
    const matrix = /matrix\(([^)]+)\)/.exec(style.transform)?.[1].split(',').map(Number)
    const own = !['none', '0deg'].includes(style.rotate) || (matrix !== undefined && (Math.abs(matrix[1]) > 0.001 || Math.abs(matrix[0] - 1) > 0.001))
    const result = own || tilted(element.parentElement)
    tiltedCache.set(element, result)
    return result
  }
  const shown = (element) => {
    const rect = element.getBoundingClientRect()
    return rect.width > 1 && rect.height > 1 && element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !element.closest('[aria-hidden="true"], #__verify_probe') && !tilted(element)
  }
  const pen = document.createElement('canvas').getContext('2d')
  /** The one line of text of an element, read on its largest type: { baseline, centre }; null without text or with more than one line. */
  const lineOf = (element) => {
    const runs = []
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.data.trim() === '' || node.parentElement.closest('svg') || !shown(node.parentElement)) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      const style = getComputedStyle(node.parentElement)
      for (const rect of range.getClientRects()) if (rect.width > 0) runs.push({ rect, style, size: parseFloat(style.fontSize) })
    }
    if (runs.length === 0) return null
    if (Math.max(...runs.map(({ rect }) => rect.top)) >= Math.min(...runs.map(({ rect }) => rect.bottom))) return null
    // A label over a bar or a picture is a stack: it is placed as a whole, not by its text.
    const [top, bottom] = [Math.min(...runs.map(({ rect }) => rect.top)), Math.max(...runs.map(({ rect }) => rect.bottom))]
    const stacked = [...element.querySelectorAll('*')].some((item) => {
      if (item.parentElement.closest('svg')) return false
      const rect = item.getBoundingClientRect()
      return rect.width > 1 && rect.height > 1 && (rect.top >= bottom || rect.bottom <= top)
    })
    if (stacked) return null
    const { rect, style } = runs.reduce((a, b) => (b.size > a.size ? b : a))
    pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    return { baseline: rect.top + Math.round(pen.measureText('x').fontBoundingBoxAscent), centre: (rect.top + rect.bottom) / 2 }
  }
  const found = []
  for (const parent of document.querySelectorAll('body, body *')) {
    if (parent.closest('svg') || (parent !== document.body && !shown(parent))) continue
    const style = getComputedStyle(parent)
    const children = [...parent.children].filter((child) => !['absolute', 'fixed'].includes(getComputedStyle(child).position) && shown(child))
      .map((element) => ({ element, rect: element.getBoundingClientRect() }))
      .sort((a, b) => a.rect.left - b.rect.left)

    for (let index = 1; index < children.length; index += 1) {
      const [a, b] = [children[index - 1], children[index]]
      const overlap = Math.min(a.rect.bottom, b.rect.bottom) - Math.max(a.rect.top, b.rect.top)
      if (b.rect.left < a.rect.right - 1 || overlap <= 0.5 * Math.min(a.rect.height, b.rect.height)) continue
      const [lineA, lineB] = [lineOf(a.element), lineOf(b.element)]
      if (lineA === null || lineB === null) continue
      const delta = Math.min(Math.abs(lineA.baseline - lineB.baseline), Math.abs(lineA.centre - lineB.centre))
      if (near(delta)) found.push({ rule: 'baseline', delta: r1(delta), part: part(parent), a: label(a.element), b: label(b.element) })
    }

    const painted = !clear(style.backgroundColor) || style.boxShadow !== 'none' || (parseFloat(style.borderLeftWidth) > 0 && !clear(style.borderLeftColor))
    const [left, right] = [parseFloat(style.paddingLeft), parseFloat(style.paddingRight)]
    const delta = Math.abs(left - right)
    if (parent === document.body || !painted || !near(delta) || parent.closest('[data-object]')) continue
    const drawnInPadding = ['::before', '::after'].some((pseudo) => {
      const drawn = getComputedStyle(parent, pseudo)
      return drawn.content !== 'none' && drawn.position === 'absolute' && parseFloat(drawn.width) > 0 && parseFloat(drawn.width) <= Math.max(left, right)
    })
    const box = parent.getBoundingClientRect()
    const [innerTop, innerBottom] = [box.top + parseFloat(style.paddingTop), box.bottom - parseFloat(style.paddingBottom)]
    const text = document.createRange()
    text.selectNodeContents(parent)
    const lines = [...parent.querySelectorAll('*'), parent].flatMap((element) => [...element.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE && node.data.trim() !== '' && shown(element)))
      .map((node) => { text.selectNodeContents(node); return text.getBoundingClientRect() })
    // An icon or a control looks lighter than text, so the box is tighter on its side: it explains less padding there, never more.
    const explained = drawnInPadding || [...parent.querySelectorAll(END_ITEM)].some((item) => {
      const rect = item.getBoundingClientRect()
      const centred = Math.abs((rect.top + rect.bottom) / 2 - (innerTop + innerBottom) / 2) <= EDGE
      if (rect.width === 0 || !(centred || rect.height >= (innerBottom - innerTop) / 2)) return false
      return left < right ? lines.every((line) => rect.left <= line.left) : lines.every((line) => rect.right >= line.right)
    })
    if (!explained) found.push({ rule: 'padding', delta: r1(delta), part: part(parent), a: `${label(parent)} left ${r1(left)} / right ${r1(right)}`, b: '' })
  }
  return found
}

/** Measures the open page; with VERIFY_R2_LOG set it appends every finding to that JSONL file for the distribution. */
export async function measureOptical(page, where, log = process.env.VERIFY_R2_LOG) {
  const optical = await page.evaluate(collectOptical)
  if (log && optical.length > 0) appendFileSync(log, optical.map((entry) => JSON.stringify({ probe: 'optical', ...where, ...entry })).join('\n') + '\n')
  return { optical }
}

const LABELS = { baseline: 'pair(s) of texts in a row off each other', padding: 'painted box(es) with uneven side padding' }

/** One line a rule, the first three findings named. */
function lines(found) {
  return Object.entries(LABELS).flatMap(([rule, text]) => {
    const ofRule = found.filter((entry) => entry.rule === rule)
    if (ofRule.length === 0) return []
    return [`${ofRule.length} ${text}: ${ofRule.slice(0, 3).map((entry) => `${entry.delta} px at ${entry.part || '(no data-part)'} (${entry.b ? `${entry.a} / ${entry.b}` : entry.a})`).join('; ')}`]
  })
}

export function opticalFailures(row, mode = OPTICAL_MODE) {
  return mode === 'block' ? lines(row.optical ?? []) : []
}

export function opticalWarnings(row, mode = OPTICAL_MODE) {
  return mode === 'block' ? [] : lines(row.optical ?? [])
}
