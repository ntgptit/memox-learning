// Carousels in verify-screen (M24 P0, docs/process/m24-home-review/README.md §3): a carousel shows one slide at a time, so measuring the page
// measured only the slide on show (the exam slide of the home hero, with ~300 px of dead space under it, was never drawn). After the usual row,
// every later slide is brought in with the carousel's own "next" button and measured with the same rules.
//
// A carousel is an element with aria-roledescription that holds slides: role=group elements with their own aria-roledescription (the WAI-ARIA
// carousel pattern; features/home/ui/home-next.tsx). The slide on show is the one without aria-hidden="true". Its "next" button is the last
// visible, enabled button of the carousel outside the slides or in the slide on show (previous comes first; a wide and a phone variant may both
// exist, one hidden).

/** Browser: every carousel of the page (outermost first, nested ones skipped) with its number of slides and the index of the slide on show. */
export function findCarousels() {
  const slidesOf = (root) => [...root.querySelectorAll('[role="group"][aria-roledescription]')].filter((slide) => slide.parentElement?.closest('[aria-roledescription]:not([role="group"])') === root)
  const roots = [...document.querySelectorAll('[aria-roledescription]:not([role="group"])')].filter((root) => slidesOf(root).length > 0)
  return roots
    .filter((root) => !roots.some((other) => other !== root && other.contains(root)))
    .map((root) => {
      const slides = slidesOf(root)
      return { count: slides.length, active: Math.max(0, slides.findIndex((slide) => slide.getAttribute('aria-hidden') !== 'true')) }
    })
}

/** Browser: marks the "next" button of carousel `index` with data-verify-carousel-next; false when it has none it can press. */
export function markCarouselNext(index) {
  const roots = [...document.querySelectorAll('[aria-roledescription]:not([role="group"])')].filter((root) => root.querySelector('[role="group"][aria-roledescription]') !== null)
  const root = roots.filter((one) => !roots.some((other) => other !== one && other.contains(one)))[index]
  if (root === undefined) return false
  const visible = (element) => {
    const box = element.getBoundingClientRect()
    const style = getComputedStyle(element)
    return box.width > 0 && box.height > 0 && style.visibility !== 'hidden' && style.display !== 'none'
  }
  // Outside the slides, or inside the slide on show: §6f puts the previous/next buttons in the slide, at the end of its action row (M24 P1).
  const reachable = (button) => {
    const slide = button.closest('[role="group"][aria-roledescription]')
    return slide === null || slide.getAttribute('aria-hidden') !== 'true'
  }
  const buttons = [...root.querySelectorAll('button')].filter((button) => reachable(button) && !button.disabled && button.getAttribute('aria-disabled') !== 'true' && visible(button))
  const next = buttons.at(-1)
  if (next === undefined) return false
  next.setAttribute('data-verify-carousel-next', '')
  return true
}

/** "slide 2/3", or "carousel 2 slide 2/3" when the page has more than one carousel. */
export function slideLabel({ carousel, carousels, slide, count }) {
  return `${carousels > 1 ? `carousel ${carousel + 1} ` : ''}slide ${slide}/${count}`
}

/**
 * Brings in every slide after the one on show, carousel by carousel, and calls `measure({ carousel, carousels, slide, count })` on each (slide is
 * 1-based). Stops a carousel when its next button is gone, disabled, or does not move it. Returns true when a slide was changed, so the caller can
 * open the route again before its next row.
 */
export async function walkCarouselSlides(page, measure, settle) {
  const carousels = await page.evaluate(findCarousels)
  let moved = false
  for (let carousel = 0; carousel < carousels.length; carousel += 1) {
    const { count } = carousels[carousel]
    let { active } = carousels[carousel]
    while (active < count - 1) {
      if (!(await page.evaluate(markCarouselNext, carousel))) break
      const next = page.locator('[data-verify-carousel-next]')
      // A next button another element lies over (the tab bar, a toast, a hero wider than the screen at the "Rất lớn" size) is pressed through the
      // DOM after a short wait, so the run reaches the later slides; the cover itself is reported by the hit-overlap probe (R2-0).
      await next.click({ timeout: 2_000 }).catch(() => next.evaluate((button) => button.click()))
      await next.evaluate((button) => button.removeAttribute('data-verify-carousel-next')).catch(() => {})
      await settle(page)
      const now = (await page.evaluate(findCarousels))[carousel]
      // Not moved, or moved back (the button pressed was "previous"): stop rather than loop.
      if (now === undefined || now.active <= active) break
      active = now.active
      moved = true
      await measure({ carousel, carousels: carousels.length, slide: active + 1, count })
    }
  }
  await page.evaluate(() => document.querySelectorAll('[data-verify-carousel-next]').forEach((button) => button.removeAttribute('data-verify-carousel-next')))
  return moved
}
