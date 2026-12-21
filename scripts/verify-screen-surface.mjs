// Invisible surfaces (M24 P3, docs/process/m24-home-review/README.md): a control or an indicator drawn in the colour of the surface it sits on.
// The hero's progress track was `bg-muted` on a `bg-muted` band, 1.00:1, so at 2 % only half a violet dot showed; a field at 1.1:1 and a chip on a
// popover were the two earlier cases (docs/defects/2026-12-10-auth-field-faint-and-button-glow-dark.yaml, 2026-12-10-dark-chip-invisible-on-popover.yaml).
//
// Two checks, each on the colours the browser paints (any CSS colour, read back through a 1 px canvas, so oklch or color-mix need no parser):
// - surface: a control's or a track's own fill against the effective background of its parent (the ancestors' fills composited up to the first
//   opaque one) under SURFACE_MIN, with no visible edge (a border or a ring at SURFACE_MIN or more against the parent).
// - indicator (WCAG 1.4.11, non-text contrast 3:1): the filled part of a progress bar, ring or slider against its track; the edge of a field
//   (border or fill, the larger) against the parent; the focus ring (outline or box-shadow) of a focusable control against the parent.
// Every measurement is kept (`surfaceSamples`) so a site-wide run can show the distribution (VERIFY_SURFACE_LOG=<file> appends JSON lines).
// The first round warned only; since the thresholds were fixed and the site came back to 0, a sample under them fails the row (SURFACE_BLOCKING).
// Not measured, each on purpose (no attribute exempts an element; docs/process/m24-home-review/p3/README.md lists them):
// - an element hidden, inert, or under aria-hidden (not an svg): nobody sees or reaches it;
// - a fill with a gradient or an image behind it or on it: no single colour to compare (behind() returns null);
// - the answer tile and the tile variants of a radio (choice, tile) for the field edge: cards named by their text, measured as surfaces instead;
// - an svg under the point where a focus ring is drawn: an icon, not the surface the ring runs over.
// collectSurfaces runs in the page (page.evaluate); the rule is pure, so the unit tests cover it.

import { appendFileSync } from 'node:fs'

/** A fill that differs from its parent by less than this, with no visible edge, is invisible. */
export const SURFACE_MIN = 1.1
/**
 * A fill under SURFACE_MIN still shows when its hue differs enough from the surface (a pillar chip: peach, sky or mint on a violet band, seen by
 * hue, which the luminance ratio ignores). OKLab distance ×100. Set at the break of the site-wide distribution (Lead chốt theo phân bố, chủ
 * dự án 2026-12-11): every sample under SURFACE_MIN had ΔEok 3.7 or less, the next one up 5.5.
 */
export const SURFACE_DELTA_E_MIN = 5
/** WCAG 1.4.11: the parts needed to see a control's state or a value. */
export const INDICATOR_MIN = 3
/**
 * Fails the row (Lead chốt theo phân bố trước khi sửa, chủ dự án 2026-12-11; not to be lowered to reach 0): thresholds fixed at SURFACE_MIN, SURFACE_DELTA_E_MIN
 * and INDICATOR_MIN, and the site-wide run back to 0 places under them (docs/process/m24-home-review/p3/README.md).
 */
export const SURFACE_BLOCKING = true

/** Runs in the page: { samples: [{ check, slot, part, ratio, fg, bg }] } for every control, track and indicator on the page. */
export function collectSurfaces({ surfaceMin = 1.1, focusLimit = Infinity } = {}) {
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const context = canvas.getContext('2d', { willReadFrequently: true })
  const cache = new Map()
  // [r, g, b, a] 0..255 / 0..1 of any CSS colour, as painted.
  const rgba = (color) => {
    if (cache.has(color)) return cache.get(color)
    context.clearRect(0, 0, 1, 1)
    context.fillStyle = '#000'
    context.fillStyle = color
    context.fillRect(0, 0, 1, 1)
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data
    const value = [r, g, b, a / 255]
    cache.set(color, value)
    return value
  }
  const over = (top, bottom) => [0, 1, 2].map((i) => top[i] * top[3] + bottom[i] * (1 - top[3])).concat(1)
  const luminance = ([r, g, b]) => {
    const linear = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }
    return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
  }
  const ratio = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100 }
  // OKLab distance ×100 (ΔEok): a hue difference the luminance ratio does not see (a peach chip on a violet band).
  const oklab = ([r, g, b]) => {
    const linear = (c) => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4 }
    const [lr, lg, lb] = [linear(r), linear(g), linear(b)]
    const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
    const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
    const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
  }
  const deltaE = (a, b) => { const [p, q] = [oklab(a), oklab(b)]; return Math.round(Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * 1000) / 10 }
  const hex = (color) => `#${color.slice(0, 3).map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`
  const fillOf = (element) => rgba(getComputedStyle(element).backgroundColor)
  const pageFill = () => { const html = fillOf(document.documentElement); const body = fillOf(document.body); return body[3] > 0 ? over(body, html[3] > 0 ? over(html, [255, 255, 255, 1]) : [255, 255, 255, 1]) : html[3] > 0 ? over(html, [255, 255, 255, 1]) : [255, 255, 255, 1] }
  // The colour behind `element`: its ancestors' fills composited up to the first opaque one; null behind a gradient or an image (not measured).
  const behind = (element) => {
    const layers = []
    for (let node = element.parentElement; node !== null; node = node.parentElement) {
      const style = getComputedStyle(node)
      if (style.backgroundImage !== 'none') return null
      const fill = rgba(style.backgroundColor)
      if (fill[3] === 0) continue
      layers.push(fill)
      if (fill[3] === 1) break
    }
    let color = layers.length > 0 && layers[layers.length - 1][3] === 1 ? layers.pop() : pageFill()
    for (let index = layers.length - 1; index >= 0; index -= 1) color = over(layers[index], color)
    return color
  }
  // The colour painted just outside `element` (where an outline or a ring is drawn), read from what is under that point: an overlay (a menu
  // button laid over a deck cover) sits on its sibling, not on its DOM parent. Off screen, or nothing found: the parent's background.
  const paintedAround = (element) => {
    const rect = element.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top - 3 >= 0 ? rect.top - 3 : rect.bottom + 3
    if (x < 0 || x >= innerWidth || y < 0 || y >= innerHeight) return behind(element)
    const under = document.elementsFromPoint(x, y).find((node) => node !== element && !element.contains(node) && !node.contains(element) && !(node instanceof SVGElement))
    if (under === undefined) return behind(element)
    const below = behind(under)
    if (below === null) return null
    const own = fillOf(under)
    return own[3] === 0 ? below : over(own, below)
  }
  const visible = (element) => {
    const rect = element.getBoundingClientRect()
    const style = getComputedStyle(element)
    return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0 && element.closest('[inert], [aria-hidden="true"]:not(svg), [hidden]') === null
  }
  const partOf = (element) => element.closest('[data-part]')?.getAttribute('data-part') ?? ''
  const slotOf = (element) => element.getAttribute('data-slot') ?? (element.getAttribute('role') ?? element.tagName.toLowerCase())
  // The first colour of a box-shadow with a spread of 1 px or more (a Tailwind ring), or null.
  const ringOf = (shadow) => {
    if (shadow === 'none') return null
    for (const part of shadow.split(/,(?![^(]*\))/)) {
      const color = part.match(/(rgba?|oklch|oklab|lab|lch|color)\([^)]*\)|#[0-9a-f]{3,8}/i)?.[0]
      const lengths = part.replace(color ?? '', '').trim().split(/\s+/).map((value) => parseFloat(value)).filter((value) => !Number.isNaN(value))
      if (color !== undefined && (lengths[3] ?? 0) >= 1 && rgba(color)[3] > 0) return rgba(color)
    }
    return null
  }
  // The colours of a visible edge: each side's border at 1 px or more, and a ring.
  const edgesOf = (style) => {
    const edges = []
    for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
      if (parseFloat(style[`border${side}Width`]) >= 1 && style[`border${side}Style`] !== 'none') edges.push(rgba(style[`border${side}Color`]))
    }
    const ring = ringOf(style.boxShadow)
    if (ring !== null) edges.push(ring)
    return edges
  }

  const samples = []
  const add = (element, check, fg, bg) => samples.push({ check, slot: slotOf(element), part: partOf(element), ratio: ratio(fg, bg), fg: hex(fg), bg: hex(bg) })

  // 1. Surfaces: a control or a track with a fill of its own.
  const SURFACES = [
    '[data-slot="progress-track"]', '[data-slot="slider-track"]', '[role="meter"]', '[data-slot="switch"]', '[data-slot="checkbox"]', '[data-slot="radio-group-item"]',
    '[data-slot="input"]', '[data-slot="textarea"]', '[data-slot="select-trigger"]', '[data-slot="input-group"]', '[data-slot="tabs-list"]', '[data-slot="toggle-group"]',
    '[data-slot="button"]', '[data-slot="toggle-group-item"]', '[data-slot="badge"]', '[data-slot="skeleton"]',
  ].join(', ')
  for (const element of document.querySelectorAll(SURFACES)) {
    if (!visible(element)) continue
    const style = getComputedStyle(element)
    const parent = behind(element)
    if (parent === null || style.backgroundImage !== 'none') continue
    const own = fillOf(element)
    if (own[3] === 0) continue
    const fill = over(own, parent)
    const edge = Math.max(0, ...edgesOf(style).map((color) => ratio(over(color, fill), parent)))
    samples.push({ check: 'surface', slot: slotOf(element), part: partOf(element), ratio: ratio(fill, parent), deltaE: deltaE(fill, parent), fg: hex(fill), bg: hex(parent), edge: Math.round(edge * 100) / 100, hasEdge: edge >= surfaceMin })
  }
  // The track of a progress ring (svg stroke) against what is behind the svg.
  for (const track of document.querySelectorAll('[data-slot="progress-ring-track"]')) {
    const svg = track.closest('svg')
    if (svg === null || !visible(svg)) continue
    const parent = behind(svg)
    if (parent === null) continue
    const stroke = over(rgba(getComputedStyle(track).stroke), parent)
    samples.push({ check: 'surface', slot: 'progress-ring-track', part: partOf(svg), ratio: ratio(stroke, parent), deltaE: deltaE(stroke, parent), fg: hex(stroke), bg: hex(parent), edge: 0, hasEdge: false })
  }

  // 2. Indicators: the filled part against its track.
  for (const fillElement of document.querySelectorAll('[data-slot="progress-indicator"], [data-slot="slider-range"]')) {
    const track = fillElement.closest('[data-slot="progress-track"], [data-slot="slider-track"]')
    if (track === null || !visible(fillElement) || fillElement.getBoundingClientRect().width < 1) continue
    const parent = behind(track)
    if (parent === null) continue
    const trackFill = over(fillOf(track), parent)
    add(fillElement, 'indicator', over(fillOf(fillElement), trackFill), trackFill)
  }
  for (const ring of document.querySelectorAll('svg[data-slot="progress-ring"]')) {
    const track = ring.querySelector('[data-slot="progress-ring-track"]')
    const share = [...ring.querySelectorAll('circle')].find((circle) => circle !== track)
    if (track == null || share === undefined || !visible(ring)) continue
    const parent = behind(ring)
    if (parent === null) continue
    const trackStroke = over(rgba(getComputedStyle(track).stroke), parent)
    samples.push({ check: 'indicator', slot: 'progress-ring', part: partOf(ring), ratio: ratio(over(rgba(getComputedStyle(share).stroke), trackStroke), trackStroke), fg: hex(rgba(getComputedStyle(share).stroke)), bg: hex(trackStroke) })
  }
  // The edge of a field: its border or its fill, whichever stands out more against the parent (either one identifies the field). A radio is its dot;
  // the answer tile and the tile variants are cards named by their text, measured as surfaces.
  const FIELDS = '[data-slot="input"]:not([data-slot="input-group"] *), [data-slot="textarea"]:not([data-slot="input-group"] *), [data-slot="select-trigger"], [data-slot="input-group"], [data-slot="checkbox"]:not([data-checked]), [data-slot="radio-group-item"][data-variant="default"]:not([data-checked]), [data-slot="switch"]:not([data-checked]), [data-ebook-write="default"]'
  for (const element of document.querySelectorAll(FIELDS)) {
    if (!visible(element)) continue
    const style = getComputedStyle(element)
    const parent = behind(element)
    if (parent === null) continue
    const fill = over(fillOf(element), parent)
    const candidates = [...edgesOf(style).map((color) => over(color, fill)), fill]
    const best = candidates.reduce((top, color) => (ratio(color, parent) > ratio(top, parent) ? color : top), fill)
    add(element, 'field-edge', best, parent)
  }
  // The focus ring: focus each focusable control without its transition (the ring would read as its first frame), read outline or ring, put focus back.
  const FOCUSABLE = 'button:not([disabled]), a[href], input:not([type="hidden"]):not([disabled]), textarea:not([disabled]), [role="switch"], [role="checkbox"], [role="radio"], [role="slider"], [role="tab"], [data-slot="select-trigger"]'
  const before = document.activeElement
  let focused = 0
  for (const element of document.querySelectorAll(FOCUSABLE)) {
    if (focused >= focusLimit) break
    if (!visible(element)) continue
    const parent = paintedAround(element)
    if (parent === null) continue
    const transition = element.style.transition
    element.style.transition = 'none'
    // A control already focused by the pointer (the first control of a dialog a click opened) keeps that focus on .focus(): drop it first.
    if (document.activeElement === element) element.blur()
    element.focus({ preventScroll: true, focusVisible: true })
    if (document.activeElement !== element) { element.style.transition = transition; continue }
    focused += 1
    // A control inside an input group or a field label holding a field draws no ring of its own: the wrapper draws it.
    const wrapper = element.matches('[data-slot="input-group-control"]') ? element.closest('[data-slot="input-group"]') : element.matches('[role="radio"], [role="checkbox"], [role="switch"]') ? element.closest('[data-slot="field-label"]:has(> [data-slot="field"])') : null
    const style = getComputedStyle(wrapper ?? element)
    const outline = parseFloat(style.outlineWidth) >= 1 && style.outlineStyle !== 'none' ? rgba(style.outlineColor) : null
    const underlineFocus =
      parseFloat(style.borderBottomWidth) >= 2 &&
      style.borderBottomStyle !== 'none' &&
      parseFloat(style.borderTopWidth) === 0 &&
      parseFloat(style.borderLeftWidth) === 0 &&
      parseFloat(style.borderRightWidth) === 0
        ? rgba(style.borderBottomColor)
        : null
    const ring = outline ?? ringOf(style.boxShadow) ?? underlineFocus
    // A two-tone indicator: an outline with a halo in the page colour filling its offset (box-shadow). The outline then always meets the halo,
    // whatever is painted around (a violet card behind a button), so the better of the two contrasts counts.
    const halo = outline === null ? null : ringOf(style.boxShadow)
    if (ring !== null) {
      const painted = over(ring, parent)
      const best = halo === null || ratio(painted, over(halo, parent)) <= ratio(painted, parent) ? parent : over(halo, parent)
      add(element, 'focus-ring', painted, best)
    }
    else samples.push({ check: 'focus-ring', slot: slotOf(element), part: partOf(element), ratio: 1, fg: 'none', bg: hex(parent) })
    element.blur()
    element.style.transition = transition
  }
  if (before instanceof HTMLElement && before !== document.body) before.focus({ preventScroll: true })
  return { samples }
}

/** The samples under their threshold: a surface without a visible edge under `surfaceMin` and with a hue too close (ΔEok under `deltaEMin`); an indicator, field edge or focus ring under `indicatorMin`. */
export function classifySurfaces(samples = [], { surfaceMin = SURFACE_MIN, deltaEMin = SURFACE_DELTA_E_MIN, indicatorMin = INDICATOR_MIN } = {}) {
  const low = (sample) => (sample.check === 'surface' ? !sample.hasEdge && sample.ratio < surfaceMin && (sample.deltaE ?? 0) < deltaEMin : sample.ratio < indicatorMin)
  return samples.filter(low).sort((a, b) => a.ratio - b.ratio)
}

const describe = (sample) => `${sample.check} ${sample.slot}${sample.part === '' ? '' : ` in ${sample.part}`} ${sample.ratio}:1${sample.deltaE === undefined ? '' : ` ΔEok ${sample.deltaE}`} (${sample.fg} on ${sample.bg})`

/** One line per kind of check that has samples under its threshold, the lowest three named. */
function surfaceLines(row) {
  const low = classifySurfaces(row.surfaceSamples)
  const byCheck = new Map()
  for (const sample of low) byCheck.set(sample.check, [...(byCheck.get(sample.check) ?? []), sample])
  return [...byCheck].map(([check, samples]) => `${samples.length} ${check} sample(s) under ${check === 'surface' ? `${SURFACE_MIN}:1 and ΔEok ${SURFACE_DELTA_E_MIN} with no edge` : `${INDICATOR_MIN}:1 (WCAG 1.4.11)`}: ${samples.slice(0, 3).map(describe).join('; ')}`)
}

/** Failures of a row once the thresholds are fixed; none while the probe warns. */
export function surfaceFailures(row, blocking = SURFACE_BLOCKING) {
  return blocking ? surfaceLines(row) : []
}

/** Warnings of a row while the probe is in its first round. */
export function surfaceWarnings(row, blocking = SURFACE_BLOCKING) {
  return blocking ? [] : surfaceLines(row).map((line) => `invisible surface: ${line}`)
}

/** Measures one row: the samples, appended to VERIFY_SURFACE_LOG (one JSON line each, with route, width, mode, state) when it is set. */
export async function measureSurfaces(page, where, log = process.env.VERIFY_SURFACE_LOG ?? '') {
  const { samples } = await page.evaluate(collectSurfaces, { surfaceMin: SURFACE_MIN })
  if (log !== '') appendFileSync(log, samples.map((sample) => `${JSON.stringify({ ...where, ...sample })}\n`).join(''))
  return { surfaceSamples: samples }
}
