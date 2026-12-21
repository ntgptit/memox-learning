import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { requirePlaywright } from './browser-check.mjs'
import { findCarousels, slideLabel, walkCarouselSlides } from './verify-screen-carousel.mjs'

// The shape of features/home/ui/home-next.tsx: a section with aria-roledescription, slides as role=group with their own roledescription (the one on
// show without aria-hidden), and a control row outside the slides: previous, a "next" button for wide screens and an icon one for phones.
const CAROUSEL = `
  <section aria-roledescription="carousel" aria-label="Things to do">
    <div class="slides">
      <div role="group" aria-roledescription="slide" aria-label="1 / 3"><h1>Exam</h1><a href="#">Continue</a></div>
      <div role="group" aria-roledescription="slide" aria-label="2 / 3" aria-hidden="true" style="visibility:hidden"><h1>Review</h1></div>
      <div role="group" aria-roledescription="slide" aria-label="3 / 3" aria-hidden="true" style="visibility:hidden"><h1>Learn</h1></div>
    </div>
    <div class="ctl">
      <button id="prev" aria-label="Previous" disabled>‹</button>
      <button id="wide" class="wide">Next: review</button>
      <button id="phone" class="phone" aria-label="Next">›</button>
    </div>
  </section>
  <style>@media (max-width: 767px) { .wide { display: none } } @media (min-width: 768px) { .phone { display: none } }</style>
  <script>
    const slides = [...document.querySelectorAll('[role=group]')]
    let current = 0
    const show = (n) => {
      current = Math.max(0, Math.min(slides.length - 1, n))
      slides.forEach((slide, i) => { slide.toggleAttribute('aria-hidden', i !== current); if (i !== current) slide.setAttribute('aria-hidden', 'true'); slide.style.visibility = i === current ? '' : 'hidden' })
      document.getElementById('prev').disabled = current === 0
      for (const id of ['wide', 'phone']) document.getElementById(id).disabled = current === slides.length - 1
    }
    document.getElementById('prev').onclick = () => show(current - 1)
    for (const id of ['wide', 'phone']) document.getElementById(id).onclick = () => show(current + 1)
  </script>`

// The shape since M24 P1 (§6f): the previous and next buttons sit in each slide, at the end of its action row; only the slide on show is reachable.
const IN_SLIDE = `
  <section aria-roledescription="carousel" aria-label="Things to do">
    ${['Exam', 'Review', 'Learn'].map((name, i) => `<div role="group" aria-roledescription="slide" aria-label="${i + 1} / 3"${i === 0 ? '' : ' aria-hidden="true" inert style="visibility:hidden"'}><h1>${name}</h1><a href="#">Go</a><button class="prev" aria-label="Previous"${i === 0 ? ' disabled' : ''}>‹</button><button class="next" aria-label="Next"${i === 2 ? ' disabled' : ''}>›</button></div>`).join('')}
  </section>
  <script>
    const slides = [...document.querySelectorAll('[role=group]')]
    let current = 0
    const show = (n) => {
      current = Math.max(0, Math.min(slides.length - 1, n))
      slides.forEach((slide, i) => { if (i === current) { slide.removeAttribute('aria-hidden'); slide.inert = false; slide.style.visibility = '' } else { slide.setAttribute('aria-hidden', 'true'); slide.inert = true; slide.style.visibility = 'hidden' } })
    }
    for (const button of document.querySelectorAll('.next')) button.onclick = () => show(current + 1)
  </script>`

describe('slideLabel', () => {
  it('names the slide and the carousel when the page has more than one', () => {
    assert.equal(slideLabel({ carousel: 0, carousels: 1, slide: 2, count: 3 }), 'slide 2/3')
    assert.equal(slideLabel({ carousel: 1, carousels: 2, slide: 2, count: 4 }), 'carousel 2 slide 2/4')
  })
})

describe('carousel walk in the browser', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  const walk = async (html, width) => {
    const page = await browser.newPage({ viewport: { width, height: 800 } })
    await page.setContent(`<body style="margin:0;font:15px sans-serif">${html}</body>`)
    const seen = []
    const moved = await walkCarouselSlides(page, async (slide) => {
      seen.push({ ...slide, heading: await page.evaluate(() => document.querySelector('[role=group]:not([aria-hidden]) h1')?.textContent) })
    }, async () => {})
    const left = await page.evaluate(() => document.querySelectorAll('[data-verify-carousel-next]').length)
    await page.close()
    return { seen, moved, left }
  }

  it('finds the carousel, how many slides it has and which one is on show', async () => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(CAROUSEL)
    assert.deepEqual(await page.evaluate(findCarousels), [{ count: 3, active: 0 }])
    await page.close()
  })

  for (const width of [360, 1440]) {
    it(`measures every slide after the first, pressing the next button visible at ${width} px`, async () => {
      const { seen, moved, left } = await walk(CAROUSEL, width)
      assert.deepEqual(seen, [
        { carousel: 0, carousels: 1, slide: 2, count: 3, heading: 'Review' },
        { carousel: 0, carousels: 1, slide: 3, count: 3, heading: 'Learn' },
      ])
      assert.equal(moved, true)
      assert.equal(left, 0, 'the mark on the next button is removed')
    })
  }

  it('presses the next button of the slide on show when the buttons sit in the slides (§6f, M24 P1)', async () => {
    const { seen, left } = await walk(IN_SLIDE, 360)
    assert.deepEqual(seen.map((slide) => `${slide.slide}/${slide.count} ${slide.heading}`), ['2/3 Review', '3/3 Learn'])
    assert.equal(left, 0)
  })

  it('a page without a carousel, or a carousel of one slide, measures nothing more', async () => {
    assert.deepEqual(await walk('<main><h1>Decks</h1></main>', 360), { seen: [], moved: false, left: 0 })
    const one = '<section aria-roledescription="carousel"><div role="group" aria-roledescription="slide"><h1>Start</h1></div></section>'
    assert.deepEqual(await walk(one, 360), { seen: [], moved: false, left: 0 })
  })

  // R2-0: at the "Rất lớn" text size the home hero runs wider than the screen and the tab bar or a toast lay over the next button, so Playwright's
  // click waited out its timeout and the whole run stopped. A covered button is pressed through the DOM; the cover itself is the hit-overlap probe's.
  it('presses a next button that another element covers, instead of stopping the run', async () => {
    const cover = '<div style="position:fixed;inset:0;z-index:10"></div>'
    const { seen } = await walk(`${CAROUSEL}${cover}`, 360)
    assert.deepEqual(seen.map((slide) => `${slide.slide}/${slide.count} ${slide.heading}`), ['2/3 Review', '3/3 Learn'])
  })

  it('stops when the next button does not move the carousel (no endless loop)', async () => {
    const stuck = CAROUSEL.replace("onclick = () => show(current + 1)", 'onclick = () => {}')
    assert.deepEqual((await walk(stuck, 360)).seen, [])
  })
})
