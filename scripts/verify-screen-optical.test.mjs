import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { requirePlaywright } from './browser-check.mjs'
import { collectOptical, opticalFailures, opticalWarnings } from './verify-screen-optical.mjs'
import { rowFailures, rowWarnings } from './verify-screen.mjs'

describe('optical findings of a row', () => {
  const row = { width: 1440, mode: 'light', optical: [
    { rule: 'baseline', delta: 2.9, part: 'rows/row/rb', a: 'span "Đề"', b: 'span "Đọc"' },
    { rule: 'padding', delta: 4, part: '', a: 'div "Ghi chú" left 16 / right 12', b: '' },
  ] }
  const lines = ['1 pair(s) of texts in a row off each other: 2.9 px at rows/row/rb (span "Đề" / span "Đọc")', '1 painted box(es) with uneven side padding: 4 px at (no data-part) (div "Ghi chú" left 16 / right 12)']

  it('warns in the report of verify:screen and does not fail the row', () => {
    assert.deepEqual(opticalWarnings(row), lines)
    assert.deepEqual(rowWarnings(row).filter((text) => lines.some((line) => text.endsWith(line))).length, 2)
    assert.deepEqual(rowFailures(row).filter((text) => lines.some((line) => text.endsWith(line))), [])
  })

  it('fails the row in block mode, and says nothing of a clean or unmeasured row', () => {
    assert.deepEqual(opticalFailures(row, 'block'), lines)
    assert.deepEqual(opticalWarnings(row, 'block'), [])
    assert.deepEqual([...opticalWarnings({ optical: [] }), ...opticalWarnings({}), ...opticalFailures({}, 'block')], [])
  })
})

describe('collectOptical in the browser', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  const measure = async (html) => {
    const page = await browser.newPage({ viewport: { width: 800, height: 600 } })
    await page.setContent(`<body style="margin:0;font:15px/20px sans-serif">${html}</body>`)
    const found = await page.evaluate(collectOptical)
    await page.close()
    return found.map(({ rule, delta }) => ({ rule, delta }))
  }
  const row = (content, align = 'center') => `<div style="display:flex;gap:16px;align-items:${align}">${content}</div>`
  const icon = '<svg width="16" height="16"></svg>'
  const box = (padding, content = 'Nội dung', extra = '') => `<div style="display:flex;width:fit-content;background:#5B3FE4;color:#fff;padding:${padding};${extra}">${content}</div>`

  it('finds two texts of one row whose baselines are 3 px apart', async () => {
    assert.deepEqual(await measure(row('<span>Trái</span><span style="position:relative;top:3px">Phải</span>')), [{ rule: 'baseline', delta: 3 }])
  })

  it('finds the drift when a text sits deeper than its row (a button beside a label)', async () => {
    assert.deepEqual(await measure(row('<span>Nhãn</span><div style="padding-top:6px"><button style="font:inherit;border:0;padding:0">Nút</button></div>')), [{ rule: 'baseline', delta: 3 }])
  })

  it('accepts two sizes in one row that share a baseline or a centre line', async () => {
    const sizes = '<span style="font-size:32px;line-height:40px">128</span><span>thẻ</span>'
    assert.deepEqual(await measure(row(sizes, 'baseline')), [])
    assert.deepEqual(await measure(row(sizes, 'center')), [])
  })

  it('leaves alone a neighbour of two lines, a stacked list and text nobody sees', async () => {
    assert.deepEqual(await measure(row('<div><div>Tên bộ thẻ</div><div style="font-size:12px;line-height:12px">4 thẻ</div></div><span style="position:relative;top:-3px">Mở</span>')), [])
    assert.deepEqual(await measure('<div><div>Một</div><div>Hai</div></div>'), [])
    assert.deepEqual(await measure(row('<span>Trái</span><span aria-hidden="true" style="position:relative;top:3px">Phải</span>')), [])
  })

  it('finds a painted box whose left and right padding are 4 px apart', async () => {
    assert.deepEqual(await measure(box('12px 12px 12px 16px')), [{ rule: 'padding', delta: 4 }])
  })

  it('accepts even padding, an unpainted box and a painted box with an icon or a control at one end', async () => {
    assert.deepEqual(await measure(box('12px 16px')), [])
    assert.deepEqual(await measure(box('12px 12px 12px 16px', 'Nội dung', 'background:none')), [])
    assert.deepEqual(await measure(box('12px 16px 12px 12px', `${icon}<span>Tạo bộ</span>`)), [])
    assert.deepEqual(await measure(box('12px 12px 12px 16px', '<span>Bộ lọc</span><button>x</button>')), [])
  })

  // First whole-site sweep: 500 of 572 findings were buttons of a fixed height (h-12, no vertical padding), so a 16 px icon was under half the box.
  it('accepts an icon centred at one end of a button of a fixed height, not an icon at the top of a tall card', async () => {
    const tall = 'height:48px;align-items:center'
    assert.deepEqual(await measure(box('0 20px 0 16px', `${icon}<span>Tạo bộ</span>`, tall)), [])
    assert.deepEqual(await measure(box('0 16px 0 20px', `<span>Câu sau</span>${icon}`, tall)), [])
    assert.deepEqual(await measure(box('12px 12px 12px 16px', `${icon}<p style="margin:0;height:80px">Thẻ cao</p>`)), [{ rule: 'padding', delta: 4 }])
  })

  it('accepts the icon of a full-width button whose content is centred, and only on the side with less padding', async () => {
    const wide = 'width:300px;height:48px;align-items:center;justify-content:center'
    assert.deepEqual(await measure(box('0 20px 0 24px', `<span>Đọc tiếp</span>${icon}`, wide)), [])
    assert.deepEqual(await measure(box('0 24px 0 20px', `<span>Đọc tiếp</span>${icon}`, wide)), [{ rule: 'padding', delta: 4 }])
  })

  it('leaves the spine of an object and a bar drawn in the wider padding alone', async () => {
    assert.deepEqual(await measure(`<div data-object="story">${box('12px 16px 12px 20px')}</div>`), [])
    assert.deepEqual(await measure(`<style>.bar{position:relative}.bar::before{content:'';position:absolute;inset:0 auto 0 0;width:4px;background:red}</style><div class="bar" style="background:#eee;padding:16px 16px 16px 20px">Mục tiêu</div>`), [])
  })

  // First sweep, /classes/$id: "Hoàn thành 2/4 bài" over its progress bar beside a row of tabs; the stack is centred as a whole.
  it('does not compare a label stacked over a bar with the text beside it', async () => {
    assert.deepEqual(await measure(row('<div><div>Hoàn thành</div><div style="margin-top:8px;height:6px;width:100px;background:#ddd"></div></div><span>Tất cả</span>')), [])
  })

  it('leaves a difference of 8 px or more alone: room kept on purpose for something', async () => {
    assert.deepEqual(await measure(box('12px 40px 12px 16px')), [])
  })
})
