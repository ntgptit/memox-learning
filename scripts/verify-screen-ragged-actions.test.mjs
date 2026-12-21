import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { requirePlaywright } from './browser-check.mjs'
import { classifyRaggedActions, collectRaggedActions, RAGGED_ACTIONS_MODE, raggedActionsFailures, raggedActionsWarnings } from './verify-screen-ragged-actions.mjs'

const group = (rows, over = {}) => ({ part: 'sec-3/tools', rows, stackedNarrow: 0, labels: ['Tìm thẻ', 'Nhập thẻ', 'Tạo bộ'], ...over })

// P8 (docs/process/m24-home-review/r2/README.md): a wrapping group of 2 to 5 action buttons or links either fits one line or stacks evenly (every
// button as wide as the line); never a short last line. Chips and filters (Toggle, ToggleGroup, Badge) are not action groups.
describe('ragged actions rules', () => {
  it('reports a group whose last line holds fewer buttons than its first, or a stack with a button short of the line', () => {
    assert.deepEqual(classifyRaggedActions([group([2, 1]), group([3]), group([1, 1]), group([1, 1], { stackedNarrow: 1 })]).over.map((entry) => entry.reason), ['short last line', 'stack with a narrow button'])
  })

  it('fails the row at every text size since the round after P8', () => {
    assert.equal(RAGGED_ACTIONS_MODE, 'block')
    const row = { width: 360, raggedActions: [{ ...group([2, 1]), reason: 'short last line' }] }
    assert.deepEqual(raggedActionsFailures(row), ['1 action group(s) wrapped unevenly (P8): 2 + 1 at sec-3/tools, short last line ("Tìm thẻ", "Nhập thẻ", "Tạo bộ")'])
    assert.deepEqual(raggedActionsWarnings(row), [])
    assert.deepEqual(raggedActionsWarnings(row, 'warn'), ['1 action group(s) wrapped unevenly (P8, warning): 2 + 1 at sec-3/tools, short last line ("Tìm thẻ", "Nhập thẻ", "Tạo bộ")'])
    assert.deepEqual(raggedActionsFailures({ width: 360 }), [])
  })
})

describe('collectRaggedActions in the browser', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  const measure = async (html) => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<body style="margin:0;font:16px/20px sans-serif"><div style="width:320px">${html}</div></body>`)
    const found = await page.evaluate(collectRaggedActions)
    await page.close()
    return found
  }
  const button = (label, width) => `<button style="width:${width}px;height:44px">${label}</button>`

  it('finds three tools buttons wrapped 2 + 1', async () => {
    const found = await measure(`<div data-part="sec-3/tools" style="display:flex;flex-wrap:wrap;gap:12px">${button('Tìm thẻ', 130)}${button('Nhập thẻ', 142)}${button('Tạo bộ', 126)}</div>`)
    assert.deepEqual(found.map(({ part, rows, stackedNarrow }) => ({ part, rows, stackedNarrow })), [{ part: 'sec-3/tools', rows: [2, 1], stackedNarrow: 0 }])
    assert.deepEqual(found[0].labels, ['Tìm thẻ', 'Nhập thẻ', 'Tạo bộ'])
  })

  it('counts a stack with a button short of the line, a link wrapper as one action, and skips chips and one-line groups', async () => {
    const stacked = await measure(`<div style="display:flex;flex-wrap:wrap;gap:12px">${button('Ôn 8 thẻ (EN → VI)', 300)}${button('Học 5 thẻ mới (EN → VI)', 220)}</div>`)
    assert.deepEqual(stacked.map(({ rows, stackedNarrow }) => ({ rows, stackedNarrow })), [{ rows: [1, 1], stackedNarrow: 2 }])
    const even = await measure(`<div style="display:flex;flex-wrap:wrap;gap:12px">${button('A', 320)}${button('B', 320)}</div>`)
    assert.deepEqual(even.map(({ rows, stackedNarrow }) => ({ rows, stackedNarrow })), [{ rows: [1, 1], stackedNarrow: 0 }])
    assert.deepEqual(await measure(`<div style="display:flex;flex-wrap:wrap;gap:12px">${button('A', 100)}${button('B', 100)}</div>`), [])
    const chips = Array.from({ length: 4 }, (_, index) => `<button data-slot="toggle-group-item" aria-pressed="false" style="width:120px;height:32px">Chip ${index}</button>`).join('')
    assert.deepEqual(await measure(`<div style="display:flex;flex-wrap:wrap;gap:8px">${chips}</div>`), [])
    // Chips and filters as the markup marks them (owner 2026-12-11: out of the rule): status pills with data-chip, a filter bar with data-filter-bar.
    const pills = `<a href="#" data-chip="" style="display:inline-block;width:300px">4 ngày liên tiếp</a><a href="#" data-chip="" style="display:inline-block;width:200px">0 trên 3 thẻ</a>`
    assert.deepEqual(await measure(`<div style="display:flex;flex-wrap:wrap;gap:8px">${pills}</div>`), [])
    assert.deepEqual(await measure(`<div data-filter-bar="" style="display:flex;flex-wrap:wrap;gap:12px">${button('Lọc bộ thẻ', 300)}${button('Chọn bộ thẻ', 200)}</div>`), [])
    const links = `<span><a href="#" style="display:inline-block;width:200px">Một</a></span><span><a href="#" style="display:inline-block;width:200px">Hai</a></span>`
    assert.deepEqual((await measure(`<div style="display:flex;flex-wrap:wrap;gap:8px">${links}</div>`)).map(({ rows }) => rows), [[1, 1]])
  })
})
