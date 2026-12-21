import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { requirePlaywright } from './browser-check.mjs'
import { classifyFoldBudget, collectFoldBudget, FOLD_BUDGET_MIN, FOLD_BUDGET_MODE, foldBudgetFailures, foldBudgetWarnings } from './verify-screen-fold-budget.mjs'

const at = (gap, over = {}) => ({ part: 'band', bandBottom: 576 - gap, tabTop: 576, gap, followed: true, ...over })

// P6 (docs/process/m24-home-review/r2/README.md): at 360 × 640 and the normal text size, the band's bottom stays 48 px above the tab bar, so the next
// block's title shows on the first screen; a screen with nothing after its band is exempt; at "Rất lớn" the run only reports.
describe('fold budget rules', () => {
  it('reports a band that leaves less than 48 px above the tab bar at 360 × 640, normal size', () => {
    assert.equal(FOLD_BUDGET_MIN, 48)
    const where = { width: 360, height: 640, textSize: '' }
    assert.deepEqual(classifyFoldBudget(at(-141), where).over, [{ ...at(-141), short: 189, info: false }])
    assert.deepEqual(classifyFoldBudget(at(48), where).over, [])
    assert.deepEqual(classifyFoldBudget(at(47), where).over.map((entry) => entry.short), [1])
  })

  it('exempts a band with no block after it, and only reports at the "Rất lớn" size', () => {
    assert.deepEqual(classifyFoldBudget(at(-50, { followed: false }), { width: 360, height: 640, textSize: '' }).over, [])
    assert.deepEqual(classifyFoldBudget(at(-50), { width: 360, height: 640, textSize: 'xl' }).over.map((entry) => entry.info), [true])
  })

  it('measures the rule at 360 × 640 only: 800 and a desktop are recorded for the histogram, not reported', () => {
    assert.deepEqual(classifyFoldBudget(at(-50), { width: 360, height: 800, textSize: '' }).over, [])
    assert.equal(classifyFoldBudget(at(-50), { width: 360, height: 800, textSize: '' }).all.length, 1)
    assert.deepEqual(classifyFoldBudget(null, { width: 360, height: 640, textSize: '' }), { over: [], all: [] })
  })

  it('blocks a short band at 360 × 640 and the normal size (owner 2026-12-11); "Rất lớn" only reports', () => {
    assert.equal(FOLD_BUDGET_MODE, 'block')
    const row = { width: 360, foldBudget: [{ ...at(-141), short: 189, info: false }] }
    assert.deepEqual(foldBudgetFailures(row), ['fold budget: band ends 141 px below the tab bar, 189 px short of the 48 px that shows the next block (P6, the owner\'s rule)'])
    assert.deepEqual(foldBudgetWarnings(row), [], 'a failure is not also a warning')
    const xl = { width: 360, foldBudget: [{ ...at(-50), short: 98, info: true }] }
    assert.deepEqual(foldBudgetFailures(xl), [])
    assert.deepEqual(foldBudgetWarnings(xl), ['fold budget: band ends 50 px below the tab bar, 98 px short of the 48 px that shows the next block (P6, "Rất lớn": report only)'])
    assert.deepEqual(foldBudgetFailures({ width: 360 }), [])
    assert.deepEqual(foldBudgetWarnings({ width: 360 }), [])
  })

  it('in warn mode a short band only warns (the mode the first pass ran in)', () => {
    const row = { width: 360, foldBudget: [{ ...at(-141), short: 189, info: false }] }
    assert.deepEqual(foldBudgetFailures(row, 'warn'), [])
    assert.equal(foldBudgetWarnings(row, 'warn').length, 1)
  })
})

describe('collectFoldBudget in the browser', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  const measure = async (html) => {
    const page = await browser.newPage({ viewport: { width: 360, height: 640 } })
    await page.setContent(`<body style="margin:0"><div style="display:flex;flex-direction:column;min-height:100vh">${html}</div></body>`)
    const found = await page.evaluate(collectFoldBudget)
    await page.close()
    return found
  }
  const tabs = '<nav data-slot="tab-bar" style="position:sticky;bottom:0;height:64px;margin-top:auto">tabs</nav>'

  it('measures from the band bottom to the top of the sticky tab bar on the first screen', async () => {
    const found = await measure(`<main><section data-part="band" style="height:600px">hero</section><section style="height:400px">next</section></main>${tabs}`)
    assert.deepEqual({ ...found, tabTop: Math.round(found.tabTop) }, { part: 'band', bandBottom: 600, tabTop: 576, gap: -24, followed: true })
  })

  it('knows a band with nothing after it, and a page with no band or no tab bar', async () => {
    assert.equal((await measure(`<main><section data-part="band" style="height:300px">only</section></main>${tabs}`)).followed, false)
    assert.equal(await measure(`<main><section style="height:300px">no band</section></main>${tabs}`), null)
    assert.equal(await measure('<main><section data-part="band" style="height:300px">band</section></main>'), null)
  })
})
