// node --test docs/process/ui-exemplars/client/tools/sp/*.test.mjs
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { after, before, describe, it } from 'node:test'

import { collectParts, conceptCacheKey, pairParts } from './parts.mjs'

const part = (name, extra = {}) => ({ name, parent: name.includes('/') ? name.slice(0, name.lastIndexOf('/')) : null, hasChildParts: false, svg: false, x: 0, y: 0, width: 10, height: 10, ...extra })

describe('pairParts', () => {
  it('pairs the two sides by name, concept order first, and a name on one side only is a finding', () => {
    const concept = [part('dhead', { hasChildParts: true }), part('dhead/h1'), part('dhead/lead'), part('foot')]
    const real = [part('dhead', { hasChildParts: true }), part('dhead/h1'), part('extra')]
    const items = pairParts(concept, real)
    assert.deepEqual(items.map((item) => item.name), ['dhead', 'dhead/h1', 'dhead/lead', 'foot', 'extra'])
    assert.deepEqual(items.map((item) => [item.c?.missing ?? 'ok', item.r?.missing ?? 'ok']), [['ok', 'ok'], ['ok', 'ok'], ['ok', 'không có data-part'], ['ok', 'không có data-part'], ['không có data-part', 'ok']])
  })

  it('a top part is a frame, a part holding parts a block (compared as a box), any other an element; an svg compares its colour', () => {
    const items = pairParts([part('mbar', { hasChildParts: true }), part('mbar/icb', { hasChildParts: true }), part('mbar/icb/i', { svg: true }), part('mbar/t')], [])
    assert.deepEqual(items.map((item) => [item.name, item.level, item.opts]), [
      ['mbar', 'khung', {}],
      ['mbar/icb', 'khối', { parent: 'mbar', box: true }],
      ['mbar/icb/i', 'phần tử', { parent: 'mbar/icb', icon: true }],
      ['mbar/t', 'phần tử', { parent: 'mbar' }],
    ])
  })
})

describe('conceptCacheKey', () => {
  it('changes with the concept file and with the measuring code, and is stable otherwise', () => {
    const key = conceptCacheKey({ concept: 'S15', width: 360, mode: 'light', html: '<p>a</p>', code: 'v1' })
    assert.equal(key, conceptCacheKey({ concept: 'S15', width: 360, mode: 'light', html: '<p>a</p>', code: 'v1' }))
    assert.match(key, /^S15-360-light-[0-9a-f]{16}$/)
    assert.notEqual(key, conceptCacheKey({ concept: 'S15', width: 360, mode: 'light', html: '<p>b</p>', code: 'v1' }))
    assert.notEqual(key, conceptCacheKey({ concept: 'S15', width: 360, mode: 'light', html: '<p>a</p>', code: 'v2' }))
  })
})

describe('collectParts in the browser', () => {
  let browser
  before(async () => {
    const require = createRequire(new URL('../../../../../../apps/web/package.json', import.meta.url))
    browser = await require('playwright').chromium.launch()
  })
  after(async () => browser?.close())

  it('measures every [data-part] in page coordinates, with its parent part, whether it holds parts and whether it is fixed', async () => {
    const page = await browser.newPage({ viewport: { width: 360, height: 400 } })
    await page.setContent(`<body style="margin:0"><div data-part="sec" style="margin-top:600px;padding:8px"><h2 data-part="sec/h2" style="font-size:20px;margin:0">Thẻ</h2></div>
      <nav data-part="tabs" style="position:fixed;bottom:0;left:0;width:360px;height:64px"><a data-part="tabs/a" href="#">Học</a></nav>
      <div data-part="bar" style="position:sticky;bottom:0;height:40px">x</div></body>`)
    await page.evaluate(() => window.scrollTo(0, 300))
    const parts = await page.evaluate(collectParts)
    const byName = Object.fromEntries(parts.map((item) => [item.name, item]))
    assert.deepEqual(Object.keys(byName), ['sec', 'sec/h2', 'tabs', 'tabs/a', 'bar'])
    assert.equal(byName.sec.y, 600, 'page coordinates, whatever the scroll')
    assert.equal(byName['sec/h2'].parent, 'sec')
    assert.equal(byName.sec.hasChildParts, true)
    assert.equal(byName['sec/h2'].tstyle['font-size'], '20px')
    assert.equal(byName.tabs.fixed, true)
    assert.equal(byName['tabs/a'].fixed, true)
    assert.equal(byName.tabs.y, 336, 'a fixed part keeps viewport coordinates')
    assert.equal(byName.bar.fixed, true, 'a sticky part too: in a whole-page shot it is not where it was measured')
    await page.close()
  })
})
