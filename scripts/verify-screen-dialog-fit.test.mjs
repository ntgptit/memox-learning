import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { requirePlaywright } from './browser-check.mjs'
import { BODY_FLOOR_REM, classifyDialogFit, collectDialogFit, DIALOG_FIT_SLACK, dialogFitFailures, dialogFitMode, dialogFitWarnings } from './verify-screen-dialog-fit.mjs'

const viewport = { width: 360, height: 640 }
const dialog = (box, over = {}) => ({ role: 'dialog', label: 'Khoảng ôn', box: { top: 0, bottom: 600, left: 16, right: 344, ...box }, viewport, title: null, actions: null, scrolls: false, ...over })

// UI-C-007, UI-A-001 (docs/process/m24-cross-review/findings/ui-c-007.md, ui-a-001.md): an open dialog taller than a 360 × 640 phone hid its title and its
// buttons, and every probe measured the page under it as clean. The rule: an open dialog or alert dialog lies wholly in the viewport.
describe('dialog fit rules', () => {
  it('reports a dialog that sticks out past any edge of the viewport by more than the slack', () => {
    assert.equal(DIALOG_FIT_SLACK, 1)
    assert.deepEqual(classifyDialogFit([dialog({ top: -125.6, bottom: 797.6 })]).map((entry) => [entry.above, entry.below]), [[125.6, 157.6]])
    assert.deepEqual(classifyDialogFit([dialog({ top: 16, bottom: 624 })]), [])
    assert.deepEqual(classifyDialogFit([dialog({ top: -1, bottom: 641 })]), [], 'one pixel of rounding is not a fault')
    assert.deepEqual(classifyDialogFit([dialog({ left: -8, right: 368 })]).map((entry) => [entry.left, entry.right]), [[8, 8]])
    assert.deepEqual(classifyDialogFit([]), [])
    assert.deepEqual(classifyDialogFit(undefined), [])
  })

  // Review round 1 of 26.3 (C1): the body of "Sửa câu 1" at 360 × 640, "Rất lớn" showed 6 of its 1369 px while the dialog stayed in the viewport.
  it('reports a scrolling body that shows less than the floor of 6 rem, and passes a short body or one at the floor', () => {
    assert.equal(BODY_FLOOR_REM, 6)
    const squeezed = classifyDialogFit([dialog({ top: 22.9, bottom: 617.1 }, { rem: 22.9, body: { visible: 6, content: 1369 } })])
    assert.deepEqual(squeezed.map((entry) => entry.bodyShort), [131.4])
    assert.match(dialogFitFailures({ width: 360, dialogFit: squeezed })[0], /body shows 6 of its 1369 px, under the floor of 137 px/)
    assert.deepEqual(classifyDialogFit([dialog({}, { rem: 16, body: { visible: 96, content: 900 } })]), [])
    assert.deepEqual(classifyDialogFit([dialog({}, { rem: 16, body: { visible: 79, content: 79 } })]), [], 'a short body that does not scroll is not held to the floor')
  })

  it('blocks on a phone (≤ 600) and from 1280 at every text size; 768 and 1024 only warn', () => {
    assert.deepEqual([360, 600, 768, 1024, 1280, 1440, 1920].map(dialogFitMode), ['block', 'block', 'warn', 'warn', 'block', 'block', 'block'])
    const over = classifyDialogFit([dialog({ top: -125.6, bottom: 797.6 }, { title: { top: -101.6, bottom: -77.6 }, actions: { top: 661.6, bottom: 757.6 } })])
    const expected = 'dialog fit: the dialog "Khoảng ôn" (923 px tall) runs 126 px above and 158 px below the 360 × 640 viewport; title top -102, actions bottom 758 (UI-C-007)'
    assert.deepEqual(dialogFitFailures({ width: 360, dialogFit: over }), [expected])
    assert.deepEqual(dialogFitWarnings({ width: 360, dialogFit: over }), [], 'a failure is not also a warning')
    assert.deepEqual(dialogFitFailures({ width: 768, dialogFit: over }), [])
    assert.deepEqual(dialogFitWarnings({ width: 768, dialogFit: over }), [expected])
    assert.deepEqual(dialogFitFailures({ width: 360 }), [])
    assert.deepEqual(dialogFitWarnings({ width: 360 }), [])
  })
})

describe('collectDialogFit in the browser', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  const measure = async (html) => {
    const page = await browser.newPage({ viewport })
    await page.setContent(`<body style="margin:0">${html}</body>`)
    const found = await page.evaluate(collectDialogFit)
    await page.close()
    return found
  }
  const centred = (inner, height, extra = '') =>
    `<div role="dialog" aria-labelledby="t" style="position:fixed;left:16px;right:16px;top:50%;transform:translateY(-50%);height:${height}px;${extra}">${inner}</div>`
  const parts = '<h2 id="t" data-slot="dialog-title" style="margin:0;height:24px">Khoảng ôn</h2><div data-slot="dialog-footer" style="height:96px"></div>'

  it('fails a centred dialog taller than the viewport (the negative case of the probe)', async () => {
    const found = await measure(centred(parts, 924))
    assert.equal(found.length, 1)
    assert.deepEqual([found[0].role, found[0].label, found[0].box.top, found[0].box.bottom], ['dialog', 'Khoảng ôn', -142, 782])
    assert.deepEqual(found[0].title, { top: -142, bottom: -118 })
    const over = classifyDialogFit(found)
    assert.deepEqual(over.map((entry) => [entry.above, entry.below]), [[142, 142]])
    assert.equal(dialogFitFailures({ width: 360, dialogFit: over }).length, 1)
  })

  it('passes a dialog held to the viewport, and says whether a part of it scrolls', async () => {
    const body = '<div style="height:200px;overflow-y:auto"><div style="height:900px"></div></div>'
    const found = await measure(centred(`${parts}${body}`, 608))
    assert.deepEqual(classifyDialogFit(found), [])
    assert.equal(found[0].scrolls, true)
    assert.deepEqual(found[0].actions, { top: 40, bottom: 136 })
  })

  it('measures the visible height of a dialog body against its content, and fails a squeezed one (the negative case of the floor)', async () => {
    const squeezed = '<div data-slot="dialog-body" style="height:6px;overflow-y:auto"><div style="height:1369px"></div></div>'
    const found = await measure(centred(`${parts}${squeezed}`, 400))
    assert.deepEqual(found[0].body, { visible: 6, content: 1369 })
    assert.equal(found[0].rem, 16)
    assert.equal(classifyDialogFit(found).length, 1)
  })

  it('skips a toast, which carries role=dialog but is no dialog', async () => {
    const toast = '<div role="dialog" data-slot="toast" style="position:fixed;bottom:-40px;left:0;width:300px;height:80px"></div>'
    assert.deepEqual(await measure(toast), [])
  })

  it('reads an alert dialog too, and skips a closed or hidden one', async () => {
    const alert = '<div role="alertdialog" aria-label="Xoá bộ thẻ?" style="position:fixed;top:-20px;left:0;width:300px;height:700px"></div>'
    const found = await measure(`${alert}<div role="dialog" data-closed="" style="position:fixed;top:-500px;height:2000px;width:10px"></div><div role="dialog" style="display:none"></div>`)
    assert.deepEqual(found.map((entry) => [entry.role, entry.label]), [['alertdialog', 'Xoá bộ thẻ?']])
    assert.deepEqual(classifyDialogFit(found).map((entry) => [entry.above, entry.below]), [[20, 40]])
  })
})
