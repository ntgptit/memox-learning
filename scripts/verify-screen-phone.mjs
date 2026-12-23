// SC32 of docs/architecture/shadcn-rules.md, measured by verify-screen at a phone width (360):
//   tap targets: every visible control at least 44 × 44 px. The hit area is the control's box, widened by its <label> elements (and their own absolute
//     ::before or ::after) and by an absolutely placed ::before or ::after (the shadcn way of growing a small control's hit area without moving the
//     layout). A control both aria-hidden and out of the tab order (tabindex -1) is skipped: no one can reach it (Base UI's form input of a Select or a
//     Checkbox); so is a Base UI focus guard. A word inside a sentence marked `data-hit="inline"` (the reader's glossary terms) is not sized:
//     WCAG 2.5.8 exempts inline targets, and behaviour.css gives it no 44 px layer, which would cover the lines above and below (24.2q).
//     A key of the app's Hangul keyboard (`[data-hangul-keyboard] [data-key]`, shared/ui/hangul-keyboard; ten keys across a 360 px phone are about 32 px)
//     is held to KEY_MIN_PX instead, WCAG 2.5.8 AA: its hit area is the key and half of the 4 px gap, so keys never overlap (Lead 2026-12-10, 24.2r).
//   hit-overlap (every measured width, 24.2q; defect 2026-12-10-radio-hit-area-40x32): the real hit area of a control (its box with its absolute
//     ::before or ::after, cut by the boxes that clip it) must not lie over another control's box and take the tap there: at the centre of the overlap
//     the topmost element is the first control. Only the part outside the control's drawn box counts (the user sees the box), and a control drawn
//     wholly on top of another one (a ⋯ button on a card link) is nested by sight. A control drawn above the other's layer is not a failure.
//     A control that something else covers there (the surface of an open popover) loses no tap: the next element under the layer must be that control.
//     Nested controls, controls under a modal (inert or aria-hidden), a control in a fixed or sticky frame against one outside it (the page scrolls
//     under the frame) and overlaps of 1 px or less are left out.
//   type sizes: at most four sizes of interface text on the phone (DESIGN.md rule 5), not counting text on an object (marked `data-object`), in inputs and
//     select triggers, in the tab bar (`data-chrome="tabs"`), in charts (svg) or hidden from assistive tech. The markers are what shared/ui and the app frame set (WBS 24.1).
// collectPhoneMetrics runs in the page (page.evaluate); the rules are pure functions, so the unit tests cover them.

export const TOUCH_MIN_PX = 44
/** The floor of a key of the Hangul keyboard (WCAG 2.5.8 AA target size, 24 × 24 CSS px; 24.2r). */
export const KEY_MIN_PX = 24
export const MAX_TYPE_SIZES = 4

/** Runs in the page: { targets: [{ label, width, height }], textSizes: [{ size, label }] }. */
export function collectPhoneMetrics() {
  const TARGETS = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="option"], [role="checkbox"], [role="radio"], [role="switch"], [role="slider"], [tabindex]:not([tabindex="-1"])'
  // A select trigger shows its value in the field's type (type-input, 16 px), as an input does (defect 2026-12-10-phone-check-counts-hidden-form-input).
  const EXEMPT_TEXT = '[data-object], input, textarea, select, [data-slot="select-trigger"], [contenteditable="true"], [data-chrome="tabs"], svg, [aria-hidden="true"]'
  // No one can touch or tab to a control that is hidden from assistive tech AND out of the tab order: the form input Base UI keeps beside a Select or a
  // Checkbox. A control with tabindex -1 alone is still pressed by hand, so it is still measured.
  // Base UI's focus guards around an open popup (a menu, a dialog) are 1 px, clipped and hidden from assistive tech: they only wrap the Tab key, no
  // finger can touch one (defect 2026-12-10-verify-screen-counts-base-ui-focus-guards-as-tap-targets).
  // A screen-reader-only control (Base UI's visually hidden Dismiss button of an open combobox: 1 px, clip-path inset(50%), no tab stop) draws nothing,
  // so no finger can touch it; a reader still reaches it, so axe keeps it.
  const screenReaderOnly = (element) => {
    const rect = element.getBoundingClientRect()
    return rect.width <= 1 && rect.height <= 1 && getComputedStyle(element).clipPath === 'inset(50%)'
  }
  const unreachable = (element) => element.matches('[data-base-ui-focus-guard]') || screenReaderOnly(element) || (element.getAttribute('tabindex') === '-1' && element.closest('[aria-hidden="true"]') !== null)
  const visible = (element) => {
    const rect = element.getBoundingClientRect()
    const style = getComputedStyle(element)
    return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none'
  }
  const union = (a, b) => ({ left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) })
  // An absolutely placed pseudo-element positioned against the control: its box from the control's box and the pseudo's offsets.
  const pseudoBox = (element, rect, which) => {
    const style = getComputedStyle(element, which)
    if (style.content === 'none' || style.position !== 'absolute' || getComputedStyle(element).position === 'static') return null
    const offset = (side) => parseFloat(style[side])
    const [top, right, bottom, left] = ['top', 'right', 'bottom', 'left'].map(offset)
    if ([top, right, bottom, left].some(Number.isNaN)) return null
    return { left: rect.left + left, top: rect.top + top, right: rect.right - right, bottom: rect.bottom - bottom }
  }
  const labelOf = (element) => (element.getAttribute('aria-label') || element.textContent || element.getAttribute('title') || element.tagName.toLowerCase()).trim().replace(/\s+/g, ' ').slice(0, 32)
  const targets = []
  const seen = new Set()
  const hits = []
  for (const element of document.querySelectorAll(TARGETS)) {
    if (seen.has(element) || !visible(element) || unreachable(element)) continue
    seen.add(element)
    const rect = element.getBoundingClientRect()
    let area = { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }
    let hit = { ...area }
    // A word inside a sentence (a glossary term of the reader, `data-hit="inline"`): WCAG 2.5.8 leaves inline targets out of the size rule, and a
    // 44 px layer on a word would cover the words of the lines above and below. Its own box still counts for the overlaps (24.2q).
    const inline = element.getAttribute('data-hit') === 'inline'
    const key = element.matches('[data-hangul-keyboard] [data-key]')
    for (const which of ['::before', '::after']) {
      const box = pseudoBox(element, rect, which)
      if (box !== null) hit = union(hit, box)
    }
    hits.push({ element, box: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom }, hit })
    // A label opens its control, so its box counts, and so does the absolute ::before that widens a label drawn as a small button (FileField, 24.2q).
    for (const label of element.labels ?? []) {
      if (!visible(label)) continue
      const box = label.getBoundingClientRect()
      area = union(area, box)
      for (const which of ['::before', '::after']) {
        const grown = pseudoBox(label, box, which)
        if (grown !== null) area = union(area, grown)
      }
    }
    for (const which of ['::before', '::after']) {
      const box = pseudoBox(element, rect, which)
      if (box !== null) area = union(area, box)
    }
    if (!inline) targets.push({ label: labelOf(element), width: Math.round((area.right - area.left) * 10) / 10, height: Math.round((area.bottom - area.top) * 10) / 10, ...(key ? { min: 24 } : {}) }) // 24 = KEY_MIN_PX (this runs in the page, out of the module's scope)
  }
  const textSizes = []
  for (const element of document.body.querySelectorAll('*')) {
    const ownText = [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim() !== '')
    if (!ownText || !visible(element) || element.closest(EXEMPT_TEXT) !== null) continue
    textSizes.push({ size: parseFloat(getComputedStyle(element).fontSize), label: element.textContent.trim().slice(0, 24) })
  }
  // hit-overlap: the overlaps where a control's hit area lies over another control's box and takes the tap there.
  function hitOverlapsIn(hits, labelOf) {
    const pageX = window.scrollX
    const pageY = window.scrollY
    // A box seen through the boxes that clip it (overflow other than visible): a layer cut off by its scroll box takes no tap there.
    const clipped = (element, box) => {
      let out = { ...box }
      for (let parent = element.parentElement; parent !== null && parent !== document.body; parent = parent.parentElement) {
        const style = getComputedStyle(parent)
        if (style.overflowX === 'visible' && style.overflowY === 'visible') continue
        const edge = parent.getBoundingClientRect()
        out = { left: Math.max(out.left, edge.left), top: Math.max(out.top, edge.top), right: Math.min(out.right, edge.right), bottom: Math.min(out.bottom, edge.bottom) }
      }
      return out
    }
    // The frame a control rides in: a fixed or sticky box moves against the page as it scrolls, so its controls are only compared with each other.
    const frameOf = (element) => {
      for (let node = element; node !== null && node !== document.body; node = node.parentElement) {
        const position = getComputedStyle(node).position
        if (position === 'fixed' || position === 'sticky') return node
      }
      return null
    }
    const live = hits
      .filter(({ element }) => element.closest('[inert], [aria-hidden="true"]') === null)
      .map((one) => ({ ...one, frame: frameOf(one.element), box: clipped(one.element, one.box), hit: clipped(one.element, one.hit) }))
      .filter(({ box }) => box.right - box.left > 0 && box.bottom - box.top > 0)
    const overlaps = []
    const reported = new Set()
    for (const a of live) {
      for (const b of live) {
        if (a === b || a.frame !== b.frame || a.element.contains(b.element) || b.element.contains(a.element)) continue
        const left = Math.max(a.hit.left, b.box.left)
        const right = Math.min(a.hit.right, b.box.right)
        const top = Math.max(a.hit.top, b.box.top)
        const bottom = Math.min(a.hit.bottom, b.box.bottom)
        if (right - left <= 1 || bottom - top <= 1) continue
        // A control drawn on top of another one (a ⋯ button on a card that is a link) is nested by sight: its layer over the card is its own.
        if (a.box.left >= b.box.left - 0.5 && a.box.right <= b.box.right + 0.5 && a.box.top >= b.box.top - 0.5 && a.box.bottom <= b.box.bottom + 0.5) continue
        // Only the invisible part counts: the overlap outside the control's drawn box (the user sees the box and taps it). Its largest strip.
        const strips = [
          { left, right, top, bottom: Math.min(bottom, a.box.top) },
          { left, right, top: Math.max(top, a.box.bottom), bottom },
          { left, right: Math.min(right, a.box.left), top, bottom },
          { left: Math.max(left, a.box.right), right, top, bottom },
        ].filter((strip) => strip.right - strip.left > 1 && strip.bottom - strip.top > 1)
        if (strips.length === 0) continue
        const strip = strips.reduce((best, one) => ((one.right - one.left) * (one.bottom - one.top) > (best.right - best.left) * (best.bottom - best.top) ? one : best))
        const key = [labelOf(a.element), labelOf(b.element), Math.round(left), Math.round(top)].join('|')
        if (reported.has(key)) continue
        // Who takes the tap at the centre of that strip. A fixed frame does not move when the page scrolls: ask where it is (24.2y; the same fix as
        // scripts/verify-screen-covered-text.mjs). Otherwise scroll the point into the viewport (elementFromPoint sees the viewport only), then ask.
        const x = (strip.left + strip.right) / 2
        const y = (strip.top + strip.bottom) / 2
        let stack
        if (a.frame !== null && getComputedStyle(a.frame).position === 'fixed') stack = document.elementsFromPoint(x, y)
        else {
          window.scrollTo(pageX + x - window.innerWidth / 2, pageY + y - window.innerHeight / 2)
          const dx = window.scrollX - pageX
          const dy = window.scrollY - pageY
          stack = document.elementsFromPoint(x - dx, y - dy)
          window.scrollTo(pageX, pageY)
        }
        if (stack.length === 0 || !a.element.contains(stack[0])) continue
        // A tap is only taken from a control that would get it without this layer. An open popover is not modal, so the page under its surface stays
        // live, but the surface covers it (defect 2026-12-23-hit-overlap-counts-control-behind-popover).
        const next = stack.find((element) => !a.element.contains(element))
        const reachesB = next !== undefined && (b.element.contains(next) || [...(b.element.labels ?? [])].some((label) => label.contains(next)))
        if (!reachesB) continue
        reported.add(key)
        overlaps.push({ a: labelOf(a.element), b: labelOf(b.element), width: Math.round((strip.right - strip.left) * 10) / 10, height: Math.round((strip.bottom - strip.top) * 10) / 10 })
      }
    }
    return overlaps
  }
  return { targets, textSizes, overlaps: hitOverlapsIn(hits, labelOf) }
}


/** Targets narrower or shorter than `min`, or than their own floor (a key of the Hangul keyboard: KEY_MIN_PX). */
export function smallTargets(targets, min = TOUCH_MIN_PX) {
  return targets.filter((target) => {
    const floor = target.min ?? min
    return target.width < floor - 0.01 || target.height < floor - 0.01
  })
}

/** The distinct type sizes, rounded to half a pixel, smallest first. */
export function typeSizes(textSizes) {
  return [...new Set(textSizes.map((text) => Math.round(text.size * 2) / 2))].sort((a, b) => a - b)
}

/** The SC32 failures of a row (a desktop row has only the hit overlaps). */
export function phoneFailures(row) {
  const failures = []
  const overlaps = row.hitOverlaps ?? []
  if (overlaps.length > 0) failures.push(`${overlaps.length} hit-overlap(s): a control's hit area takes the tap over another control: ${overlaps.slice(0, 3).map((one) => `"${one.a}" over "${one.b}" ${one.width}×${one.height}`).join('; ')}`)
  const small = row.smallTargets ?? []
  if (small.length > 0) failures.push(`${small.length} tap target(s) under ${TOUCH_MIN_PX}×${TOUCH_MIN_PX} px (SC32): ${small.slice(0, 4).map((target) => `"${target.label}" ${target.width}×${target.height}${target.min === undefined ? '' : ` (key, floor ${target.min})`}`).join('; ')}`)
  const sizes = row.typeSizes ?? []
  if (sizes.length > MAX_TYPE_SIZES) failures.push(`${sizes.length} type sizes on the phone (SC32: at most ${MAX_TYPE_SIZES}): ${sizes.join(', ')} px`)
  return failures
}

/**
 * The focus guards Base UI puts around an open popup (menu, dialog): 1 px spans, clipped, aria-hidden with tabindex 0 so the focus loops inside the popup.
 * No finger and no screen reader reaches them, so neither the tap-target count nor axe counts them (defect
 * 2026-12-10-verify-screen-counts-base-ui-focus-guards-as-tap-targets). Only this attribute is left out: every axe rule stays on for the rest of the page.
 */
export const BASE_UI_FOCUS_GUARD = '[data-base-ui-focus-guard]'

/** axe (wcag2a, wcag2aa, wcag21aa) on the page, without the Base UI focus guards. `AxeBuilder` is @axe-core/playwright's default export. */
export function axeScan(AxeBuilder, page) {
  return new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).exclude(BASE_UI_FOCUS_GUARD).analyze()
}
