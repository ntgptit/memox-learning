// Slide steady (defect 2026-12-11-home-hero-slides-shift-title-and-button): the parts of a carousel's slides stay put when the slide changes. The owner
// saw the small line, the title and the main button of the Học page hero move and the button change width from one slide to the next ("khi chuyển thẻ
// bị mỏi mắt"); every probe measured one slide at a time, so none compared the slides.
// collectSlideSteady runs in the page (page.evaluate, self-contained); classifySlideSteady is pure, so the unit tests cover the rule.
//
// Measure: a carousel is an element with two or more child slides (`role="group"` with `aria-roledescription`, as the hero and the verify-screen
// carousel walker know them). The slides share one grid cell, so the hidden ones are laid out too and every slide is measured at once. A slide marks
// the parts that must not move with `data-slide-anchor="<name>"`; the top of each part (from the top of its slide) and its width are compared.
// Rule: a part's top differs by more than 1 px between two slides, or the width of the `action` part does (the other parts' widths follow their words).
// It blocks at the widths the whole-site scan covered before it blocked (owner 2026-12-11: 360 and 1440, light and dark; a phone width, ≤ 600, and
// 1440 and wider), at every text size; at 768 and 1024 it warns.
import { appendFileSync } from 'node:fs'

/** The spread (px) of a part's top or of the action's width across the slides that is still steady. */
export const SLIDE_STEADY_MAX = 1
/** Whether the rule blocks at a width: a phone (≤ 600) or a desktop of 1440 and wider, the widths of the scan; 768 and 1024 only warn. */
export function slideSteadyMode(width) {
  return width <= 600 || width >= 1440 ? 'block' : 'warn'
}
/** The parts whose width is held too: the main action. */
export const WIDTH_HELD = ['action']

/** Runs in the page: every carousel's slides with the box of each marked part, or [] when there is none. */
export function collectSlideSteady() {
  const isSlide = (element) => element.getAttribute('role') === 'group' && element.hasAttribute('aria-roledescription')
  const parents = new Set([...document.querySelectorAll('[role="group"][aria-roledescription]')].map((slide) => slide.parentElement).filter(Boolean))
  const carousels = []
  for (const parent of parents) {
    const slides = [...parent.children].filter(isSlide)
    if (slides.length < 2) continue
    const measured = slides.map((slide) => {
      const top = slide.getBoundingClientRect().top
      const parts = {}
      for (const part of slide.querySelectorAll('[data-slide-anchor]')) {
        const name = part.getAttribute('data-slide-anchor')
        const box = part.getBoundingClientRect()
        // A part that is not drawn at this width (display: none) has no place to keep; the first of a name counts.
        if (name in parts || (box.width === 0 && box.height === 0)) continue
        parts[name] = { top: Math.round((box.top - top) * 10) / 10, width: Math.round(box.width * 10) / 10 }
      }
      return parts
    })
    carousels.push({ label: parent.closest('[aria-label]')?.getAttribute('aria-label') ?? 'carousel', slides: measured })
  }
  return carousels
}

/** The parts that move: [{ label, part, measure, values, spread }]. Pure. */
export function classifySlideSteady(carousels) {
  const moved = []
  for (const { label, slides } of carousels ?? []) {
    const names = [...new Set(slides.flatMap((parts) => Object.keys(parts)))]
    for (const part of names) {
      const present = slides.map((parts) => parts[part]).filter(Boolean)
      if (present.length < 2) continue
      for (const measure of WIDTH_HELD.includes(part) ? ['top', 'width'] : ['top']) {
        const values = present.map((box) => box[measure])
        const spread = Math.round((Math.max(...values) - Math.min(...values)) * 10) / 10
        if (spread > SLIDE_STEADY_MAX) moved.push({ label, part, measure, values, spread })
      }
    }
  }
  return moved
}

const describe = (entry) => `slide steady: the ${entry.part} of "${entry.label}" changes its ${entry.measure} by ${entry.spread} px between slides (${entry.values.join(' / ')}; at most ${SLIDE_STEADY_MAX})`

export function slideSteadyFailures(row, mode = slideSteadyMode(row.width)) {
  return mode === 'block' ? (row.slideSteady ?? []).map(describe) : []
}

export function slideSteadyWarnings(row, mode = slideSteadyMode(row.width)) {
  return mode === 'block' ? [] : (row.slideSteady ?? []).map(describe)
}

/** Measures the open page; with VERIFY_R2_LOG set it appends the row's carousels to that JSONL file. */
export async function measureSlideSteady(page, where, log = process.env.VERIFY_R2_LOG) {
  const carousels = await page.evaluate(collectSlideSteady)
  if (log && carousels.length > 0) appendFileSync(log, carousels.map((carousel) => JSON.stringify({ probe: 'slide-steady', ...where, ...carousel })).join('\n') + '\n')
  return { slideSteady: classifySlideSteady(carousels) }
}
