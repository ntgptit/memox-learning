import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { browserLaunchOptions, requirePlaywright } from './browser-check.mjs'
import { classifyStackReturn, measureStackReturn, runsStackReturn, STACK_RETURN_NARROW, STACK_RETURN_WIDTH, stackReturnFailures } from './verify-screen-stack-return.mjs'

// Defect 2026-12-12-action-group-stuck-stacked-after-widening: a group that stacked at 360 stayed stacked at 1440.
describe('stack return rules', () => {
  const group = (label, stacked) => ({ label, stacked })

  it('fails a group whose flag differs after the round trip, either way', () => {
    assert.deepEqual(classifyStackReturn([group('Ôn tập', false), group('Tìm', false)], [group('Ôn tập', true), group('Tìm', false)]), [{ label: 'Ôn tập', before: false, after: true }])
    assert.deepEqual(classifyStackReturn([group('A', true)], [group('A', false)]), [{ label: 'A', before: true, after: false }])
  })

  it('passes the same flags, and does not compare a different set of groups (another form factor drew other groups)', () => {
    assert.deepEqual(classifyStackReturn([group('A', true), group('B', false)], [group('A', true), group('B', false)]), [])
    assert.deepEqual(classifyStackReturn([group('A', false)], [group('A', true), group('B', false)]), [])
    assert.deepEqual(classifyStackReturn([group('A', false)], [group('C', true)]), [])
  })

  it('runs once per route and state in a --final run: 1440 light only', () => {
    assert.equal(runsStackReturn({ width: 1440, mode: 'light' }, true), true)
    assert.equal(runsStackReturn({ width: 1440, mode: 'dark' }, true), false)
    assert.equal(runsStackReturn({ width: 360, mode: 'light' }, true), false)
    assert.equal(runsStackReturn({ width: 1920, mode: 'light', overflowOnly: true }, true), false)
    assert.equal(runsStackReturn({ width: 1440, mode: 'light' }, false), false)
  })

  it('words a failure with the group and both forms', () => {
    assert.deepEqual(stackReturnFailures({ stackReturn: [{ label: 'Ôn tập', before: false, after: true }] }), [`stack return: the action group "Ôn tập" is stacked after the window went to ${STACK_RETURN_NARROW} px and back to ${STACK_RETURN_WIDTH} px (it was one row)`])
    assert.deepEqual(stackReturnFailures({}), [])
  })
})

describe('measureStackReturn in the browser', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch(browserLaunchOptions())
  })
  after(async () => browser?.close())

  const page = (script) => `<body style="margin:0"><div style="display:flex;flex-direction:row"><div data-slot="action-group" id="g" style="display:flex;gap:12px"><button style="width:200px">Ôn tập</button><button style="width:200px">Thêm thẻ</button></div></div>
<script>const g = document.getElementById('g'); const fit = () => window.innerWidth >= 424; ${script}; new ResizeObserver(update).observe(document.body); update()</script></body>`
  const measure = async (script) => {
    const tab = await browser.newPage({ viewport: { width: STACK_RETURN_WIDTH, height: 900 } })
    await tab.setContent(page(script))
    const frames = () => tab.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
    const found = await measureStackReturn(tab, { resize: (target, width) => target.setViewportSize({ width, height: 900 }), settle: frames })
    await tab.close()
    return found.stackReturn
  }

  it('fails a group that stacks on the narrow window and never goes back (negative)', async () => {
    const found = await measure("const update = () => { if (!fit()) g.dataset.stacked = '' }")
    assert.deepEqual(found, [{ label: 'Ôn tậpThêm thẻ', before: false, after: true }])
  })

  it('passes a group that goes back to one row', async () => {
    assert.deepEqual(await measure("const update = () => { if (fit()) delete g.dataset.stacked; else g.dataset.stacked = '' }"), [])
  })

  it('skips a page without action groups', async () => {
    const tab = await browser.newPage({ viewport: { width: STACK_RETURN_WIDTH, height: 900 } })
    await tab.setContent('<p>none</p>')
    let resized = 0
    const found = await measureStackReturn(tab, { resize: async () => { resized += 1 }, settle: async () => {} })
    await tab.close()
    assert.deepEqual([found.stackReturn, resized], [[], 0])
  })
})
