import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { requirePlaywright } from './browser-check.mjs'
import { classifyRowMisalign, collectRowMisalign, ROW_MISALIGN_MAX, ROW_MISALIGN_MODES, rowMisalignFailures, rowMisalignMode, rowMisalignWarnings } from './verify-screen-row-misalign.mjs'

const entry = (delta, over = {}) => ({ slot: 'deck-cover-caption', part: 'sec/g5', index: 1, items: 3, delta, texts: ['32 thẻ', '100 thẻ'], ...over })

// P7 (docs/process/m24-home-review/r2/README.md): in one row of items with the same data-slot, the matching parts (name, count line, bar) sit at the
// same height from the top of the item; more than 2 px apart is reported. The owner's photo: a 1-line name beside a 2-line one put the bars 22 px apart.
describe('row misalign rules', () => {
  it('reports a matching part more than 2 px apart in one row', () => {
    assert.equal(ROW_MISALIGN_MAX, 2)
    assert.deepEqual(classifyRowMisalign([entry(22), entry(2), entry(3)]).over.map((found) => found.delta), [22, 3])
    assert.equal(classifyRowMisalign([entry(22), entry(2)]).all.length, 2)
  })

  it('fails the row at the normal text size, and only warns at "Lớn" until the owner answers the /decks question', () => {
    assert.deepEqual(ROW_MISALIGN_MODES, { md: 'block', lg: 'warn', tablet: 'warn', desktop: 'block' })
    assert.equal(rowMisalignMode(''), 'block', 'a run without --text-size is the normal size')
    const md = { width: 360, rowMisalign: [entry(22)], rowMisalignTextSize: 'md' }
    assert.deepEqual(rowMisalignFailures(md), ['1 row(s) of deck-cover-caption with parts out of line (P7, block): part 2 of 3 items 22 px apart at sec/g5 ("32 thẻ" / "100 thẻ")'])
    assert.deepEqual(rowMisalignWarnings(md), [])
    const lg = { ...md, rowMisalignTextSize: 'lg' }
    assert.deepEqual(rowMisalignFailures(lg), [])
    assert.deepEqual(rowMisalignWarnings(lg), ['1 row(s) of deck-cover-caption with parts out of line (P7, warning): part 2 of 3 items 22 px apart at sec/g5 ("32 thẻ" / "100 thẻ")'])
    assert.deepEqual(rowMisalignWarnings({ width: 360 }), [])
  })

  // KH-2 (docs/plans/2026-12-12-remediation-roadmap.md): P7 applies at 1440, the width of --final; 768 and 1024 keep warning.
  it('blocks at a phone width and from 1280 px at the normal text size; above a phone and below 1280 it warns', () => {
    assert.equal(rowMisalignMode('md', 360), 'block')
    assert.equal(rowMisalignMode('md', 600), 'block')
    for (const width of [601, 768, 1024, 1279]) assert.equal(rowMisalignMode('md', width), 'warn', `${width}`)
    for (const width of [1280, 1440, 1920]) assert.equal(rowMisalignMode('md', width), 'block', `${width}`)
    const tablet = { width: 768, rowMisalign: [entry(22)], rowMisalignTextSize: 'md' }
    assert.deepEqual(rowMisalignFailures(tablet), [])
    assert.equal(rowMisalignWarnings(tablet).length, 1)
    const desktop = { width: 1440, rowMisalign: [entry(13)], rowMisalignTextSize: 'md' }
    assert.deepEqual(rowMisalignFailures(desktop), ['1 row(s) of deck-cover-caption with parts out of line (P7, block): part 2 of 3 items 13 px apart at sec/g5 ("32 thẻ" / "100 thẻ")'])
    assert.deepEqual(rowMisalignWarnings(desktop), [])
  })

  it('only warns at "Lớn" at every width', () => {
    for (const width of [360, 768, 1280, 1440]) assert.equal(rowMisalignMode('lg', width), 'warn', `${width}`)
  })
})

describe('collectRowMisalign in the browser', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  const measure = async (html) => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<body style="margin:0;font:16px/20px sans-serif">${html}</body>`)
    const found = await page.evaluate(collectRowMisalign)
    await page.close()
    return found
  }
  const caption = (name, count) => `<li style="width:150px"><div data-slot="deck-cover-caption" style="display:flex;flex-direction:column"><p style="margin:0">${name}</p><p style="margin:0">${count}</p><div role="progressbar" style="height:4px"></div></div></li>`

  it('finds the count line and the bar of a caption pushed down by a two-line name', async () => {
    const found = await measure(`<ul data-part="sec/g5" style="display:flex;gap:16px;list-style:none;margin:0;padding:0">${caption('감정 표현', '32 thẻ')}${caption('korean_flashcards_TOPIK_II words long', '100 thẻ')}</ul>`)
    assert.deepEqual(found.map(({ slot, part, index, items, delta }) => ({ slot, part, index, items, delta })), [
      { slot: 'deck-cover-caption', part: 'sec/g5', index: 1, items: 2, delta: 20 },
      { slot: 'deck-cover-caption', part: 'sec/g5', index: 2, items: 2, delta: 20 },
    ])
    assert.deepEqual(found[0].texts, ['32 thẻ', '100 thẻ'])
  })

  // R2-0 first sweep: two buttons of an exam's bottom bar, "‹ Trước" (icon then text) beside "Câu tiếp ›" (text then icon), were read as parts out of
  // line: the k-th child of one was an svg, of the other a span. Matching parts are the same kind of element at the same place.
  it('compares only parts of the same kind: an icon before the text beside an icon after it is not out of line', async () => {
    const icon = '<svg width="16" height="16"></svg>'
    const found = await measure(`<div style="display:flex;gap:8px;align-items:center"><button data-slot="button" style="display:flex;align-items:center;height:44px">${icon}<span>Trước</span></button><button data-slot="button" style="display:flex;align-items:center;height:44px"><span>Câu tiếp</span>${icon}</button></div>`)
    assert.deepEqual(found, [])
  })

  it('reads the visible text of a part, not its hidden text', async () => {
    const hidden = (name, count) => `<li style="width:150px"><div data-slot="deck-cover-caption" style="display:flex;flex-direction:column"><p style="margin:0">${name}</p><p style="margin:0">${count}<span style="display:none">x</span></p></div></li>`
    const found = await measure(`<ul style="display:flex;gap:16px;list-style:none;margin:0;padding:0">${hidden('A', '1 thẻ')}${hidden('a much longer name here', '2 thẻ')}</ul>`)
    assert.deepEqual(found[0].texts, ['1 thẻ', '2 thẻ'])
  })

  it('measures each line of a grid on its own, and leaves a stacked list alone', async () => {
    // Two rows of two in a grid: only the second row is uneven.
    const grid = await measure(`<ul data-part="grid" style="display:grid;grid-template-columns:150px 150px;gap:16px;list-style:none;margin:0;padding:0">${caption('A', '1')}${caption('B', '2')}${caption('C', '3')}${caption('a much longer name here', '4')}</ul>`)
    assert.deepEqual(grid.map(({ index, items }) => ({ index, items })), [{ index: 1, items: 2 }, { index: 2, items: 2 }])
    // One item a line (a list down the page) is not a row.
    assert.deepEqual(await measure(`<ul style="list-style:none;margin:0;padding:0">${caption('A', '1')}${caption('a much longer name here', '2')}</ul>`), [])
  })

  it('ignores aria-hidden decorative layers inside a slot (e.g. a folder cover beside a fanned deck cover)', async () => {
    const folder = '<div data-slot="deck-cover" style="position:relative;width:150px;height:120px"><span aria-hidden="true" style="position:absolute;top:0;height:16px;width:48px"></span><span aria-hidden="true" style="position:absolute;top:16px;height:100px;width:150px"></span><div style="margin-top:24px;height:96px">Folder</div></div>'
    const deck = '<div data-slot="deck-cover" style="position:relative;width:150px;height:120px"><span aria-hidden="true" style="position:absolute;top:14px;height:90px;width:130px"></span><span aria-hidden="true" style="position:absolute;top:14px;height:90px;width:130px"></span><div style="margin-top:12px;height:96px">Deck</div></div>'
    assert.deepEqual(await measure(`<div style="display:flex;gap:16px">${folder}${deck}</div>`), [])
  })
})
