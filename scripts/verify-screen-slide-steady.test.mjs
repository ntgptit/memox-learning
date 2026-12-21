import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { requirePlaywright } from './browser-check.mjs'
import { classifySlideSteady, collectSlideSteady, SLIDE_STEADY_MAX, slideSteadyFailures, slideSteadyMode, slideSteadyWarnings } from './verify-screen-slide-steady.mjs'

// Defect 2026-12-11-home-hero-slides-shift-title-and-button: the line, the title and the button of the Học page hero moved from slide to slide, and
// the button changed width; at most 1 px of either.
describe('slide steady rules', () => {
  const carousel = (...slides) => [{ label: 'Việc cần làm', slides }]

  it('fails a part whose top moves more than 1 px between slides, and the action\'s width', () => {
    assert.equal(SLIDE_STEADY_MAX, 1)
    const moved = classifySlideSteady(carousel(
      { meta: { top: 0, width: 300 }, title: { top: 30, width: 200 }, action: { top: 217, width: 135 } },
      { meta: { top: 0, width: 300 }, title: { top: 35, width: 180 }, action: { top: 198, width: 165 } },
    ))
    assert.deepEqual(moved.map((entry) => `${entry.part} ${entry.measure} ${entry.spread}`), ['title top 5', 'action top 19', 'action width 30'])
  })

  it('lets 1 px through, ignores the width of parts that follow their words, and a part on one slide only', () => {
    assert.deepEqual(classifySlideSteady(carousel(
      { title: { top: 30, width: 200 }, action: { top: 217, width: 165 }, bar: { top: 120, width: 300 } },
      { title: { top: 31, width: 150 }, action: { top: 217.5, width: 165.8 } },
    )), [])
    assert.deepEqual(classifySlideSteady([]), [])
    assert.deepEqual(classifySlideSteady(undefined), [])
  })

  it('blocks at the scanned widths (a phone, 1440 and wider) and warns at 768 and 1024 (owner 2026-12-11)', () => {
    assert.deepEqual([360, 600, 768, 1024, 1440, 1920].map(slideSteadyMode), ['block', 'block', 'warn', 'warn', 'block', 'block'])
    const moved = [{ label: 'Việc cần làm', part: 'title', measure: 'top', values: [30, 35], spread: 5 }]
    assert.equal(slideSteadyFailures({ width: 1440, slideSteady: moved }).length, 1)
    assert.deepEqual(slideSteadyWarnings({ width: 1440, slideSteady: moved }), [])
    assert.deepEqual(slideSteadyFailures({ width: 768, slideSteady: moved }), [])
    assert.equal(slideSteadyWarnings({ width: 1024, slideSteady: moved }).length, 1)
  })

  it('words a failure with the part, the measure and the values', () => {
    const row = { width: 360, slideSteady: [{ label: 'Việc cần làm', part: 'action', measure: 'width', values: [135, 165], spread: 30 }] }
    assert.deepEqual(slideSteadyFailures(row), ['slide steady: the action of "Việc cần làm" changes its width by 30 px between slides (135 / 165; at most 1)'])
    assert.deepEqual(slideSteadyFailures({}), [])
  })
})

describe('collectSlideSteady in the browser', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  const measure = async (html) => {
    const page = await browser.newPage({ viewport: { width: 360, height: 640 } })
    await page.setContent(`<body style="margin:0">${html}</body>`)
    const found = await page.evaluate(collectSlideSteady)
    await page.close()
    return found
  }
  const slide = (inner, hidden = false) => `<div role="group" aria-roledescription="slide" style="grid-area:1/1;display:flex;flex-direction:column;${hidden ? 'visibility:hidden' : ''}">${inner}</div>`

  it('measures every slide of one cell, the hidden ones too, from the top of each slide', async () => {
    const found = await measure(`<section aria-label="Việc cần làm"><div style="display:grid">${slide('<p data-slide-anchor="meta" style="margin:0;height:20px">a</p><h1 data-slide-anchor="title" style="margin:0;height:40px">b</h1><a data-slide-anchor="action" style="display:block;width:120px;height:48px">go</a>')}${slide('<p data-slide-anchor="meta" style="margin:0;height:20px">a</p><div style="height:6px"></div><h1 data-slide-anchor="title" style="margin:0;height:40px">b</h1><a data-slide-anchor="action" style="display:block;width:150px;height:48px">go on</a>', true)}</div></section>`)
    assert.equal(found.length, 1)
    assert.equal(found[0].label, 'Việc cần làm')
    assert.deepEqual(found[0].slides.map((parts) => [parts.title.top, parts.action.width]), [[20, 120], [26, 150]])
    assert.deepEqual(classifySlideSteady(found).map((entry) => `${entry.part} ${entry.measure}`), ['title top', 'action top', 'action width'])
  })

  it('skips a lone slide and parts that are not drawn', async () => {
    assert.deepEqual(await measure(`<div>${slide('<p data-slide-anchor="meta">a</p>')}</div>`), [])
    const found = await measure(`<div style="display:grid">${slide('<p data-slide-anchor="bar" style="display:none">a</p>')}${slide('<p data-slide-anchor="bar">a</p>')}</div>`)
    assert.deepEqual(found[0].slides.map((parts) => Object.keys(parts)), [[], ['bar']])
  })
})
