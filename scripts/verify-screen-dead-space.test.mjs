import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { requirePlaywright } from './browser-check.mjs'
import { classifyDeadSpace, collectDeadSpace, DEAD_SPACE_LIMIT, DEAD_SPACE_MODE, deadSpaceFailures, deadSpaceWarnings, histogram } from './verify-screen-dead-space.mjs'

const run = (px, over = {}) => ({ kind: 'bottom', px, part: 'band/hero2/txt', tag: 'div', text: 'Làm tiếp đề', box: { x: 0, y: 0, width: 300, height: px }, ...over })

describe('dead space rules', () => {
  it('keeps the runs over the limit of the width class, largest first', () => {
    const { over, all } = classifyDeadSpace([run(40), run(187), run(100)], 360)
    assert.deepEqual(over.map((entry) => entry.px), [187, 100])
    assert.deepEqual(all.map((entry) => entry.px), [187, 100, 40])
    assert.deepEqual(classifyDeadSpace([run(100), run(152)], 1440).over.map((entry) => entry.px), [152], `desktop limit ${DEAD_SPACE_LIMIT.desktop}`)
  })

  it('warns in warn mode and fails in block mode, never both', () => {
    const row = { width: 360, deadSpace: [run(187)] }
    assert.deepEqual(deadSpaceWarnings(row, 'warn'), ['1 dead space run(s) over 96 px (warning until the owner sets the limit): bottom 187 px at band/hero2/txt ("Làm tiếp đề")'])
    assert.deepEqual(deadSpaceFailures(row, 'warn'), [])
    assert.deepEqual(deadSpaceFailures(row, 'block'), ['1 dead space run(s) over 96 px: bottom 187 px at band/hero2/txt ("Làm tiếp đề")'])
    assert.deepEqual(deadSpaceWarnings(row, 'block'), [])
    assert.deepEqual(deadSpaceWarnings({ width: 360 }), [], 'an overflow-only row measures nothing')
  })

  it('blocks since the limits were settled: 96 px on a phone, 128 px on a desktop (Lead for the owner 2026-12-11)', () => {
    assert.equal(DEAD_SPACE_MODE, 'block')
    assert.deepEqual(DEAD_SPACE_LIMIT, { phone: 96, desktop: 128 })
  })

  it('a row with a bottom or between run over the limit fails in the default mode; beside and tail never do', () => {
    assert.equal(deadSpaceFailures({ width: 360, deadSpace: classifyDeadSpace([run(97)], 360).over }).length, 1)
    assert.equal(deadSpaceFailures({ width: 360, deadSpace: classifyDeadSpace([run(96)], 360).over }).length, 0, 'at the limit passes')
    assert.equal(deadSpaceFailures({ width: 1440, deadSpace: classifyDeadSpace([run(129, { kind: 'between' })], 1440).over }).length, 1)
    assert.equal(deadSpaceFailures({ width: 1440, deadSpace: classifyDeadSpace([run(500, { kind: 'beside' }), run(500, { kind: 'tail' })], 1440).over }).length, 0)
    assert.deepEqual(deadSpaceWarnings({ width: 360, deadSpace: [run(187)] }), [], 'no warning once it fails')
  })

  it('counts runs per width in buckets and lists the largest once across modes', () => {
    const entries = [
      { route: '/study', width: 360, mode: 'light', state: 'data', ...run(187) },
      { route: '/study', width: 360, mode: 'dark', state: 'data', ...run(187) },
      { route: '/study', width: 360, mode: 'light', state: 'data', ...run(40, { kind: 'between' }) },
      { route: '/decks', width: 1440, mode: 'light', state: 'data', ...run(152, { part: 'sec-2' }) },
    ]
    const result = histogram(entries, 5)
    assert.deepEqual(result.byWidth.map((row) => [row.width, row.runs, row.buckets.filter((bucket) => bucket.count > 0).map((bucket) => `${bucket.low}:${bucket.count}`)]), [
      [360, 3, ['32:1', '128:2']],
      [1440, 1, ['128:1']],
    ])
    assert.deepEqual(result.largest.map((entry) => `${entry.route} ${entry.width} ${entry.mode} ${entry.px}`), ['/study 360 light 187', '/decks 1440 light 152', '/study 360 light 40'], 'the same run in light and dark is listed once')
  })
})

describe('collectDeadSpace in the browser', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  const runsIn = async (html) => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<body style="margin:0;font:15px/20px sans-serif"><div id="root">${html}</div></body>`)
    const runs = await page.evaluate(collectDeadSpace, 32)
    await page.close()
    return runs.map(({ kind, px, part }) => `${kind} ${px} ${part}`)
  }

  it('finds the hole under a shorter slide that shares a grid cell with a taller one (the owner\'s photo)', async () => {
    const html = `<div data-part="band/hero2" style="display:grid">
      <div data-part="band/hero2/txt" style="grid-area:1/1;display:flex;flex-direction:column"><h1 style="margin:0;height:40px">Làm tiếp</h1><a style="height:44px">Làm tiếp</a></div>
      <div style="grid-area:1/1;visibility:hidden;height:300px"><p>Ôn tập</p></div>
    </div><section>Bộ thẻ đang học</section>`
    assert.deepEqual(await runsIn(html), ['bottom 216 band/hero2/txt'])
  })

  it('measures a gap between stacked children, not between side-by-side ones, and not the padding', async () => {
    const html = `<section data-part="sec" style="padding:48px 0">
      <div style="height:20px">a</div><div style="height:20px;margin-top:120px">b</div>
      <div style="display:flex;gap:200px"><span>c</span><span>d</span></div>
    </section><footer>after</footer>`
    assert.deepEqual(await runsIn(html), ['between 120 sec'])
  })

  it('skips data-allow-space, a min-height filler, a scroll box, hidden and aria-hidden subtrees', async () => {
    const html = `<div data-part="a" data-allow-space style="height:300px"><p style="margin:0">a</p></div>
      <div data-part="b" style="min-height:300px"><p style="margin:0">b</p></div>
      <div data-part="c" style="height:300px;overflow-y:auto"><p style="margin:0">c</p></div>
      <div data-part="d" aria-hidden="true" style="height:300px"><p style="margin:0">d</p></div>
      <div data-part="e" style="height:300px;visibility:hidden"><p style="margin:0">e</p></div>`
    assert.deepEqual(await runsIn(html), [])
  })

  it('calls the hole of a column stretched beside a taller one "beside", and does not report it', async () => {
    const html = `<div style="display:grid;grid-template-columns:1fr 1fr"><section data-part="left"><p style="margin:0">a</p></section><section data-part="right"><p style="margin:0">b</p><div style="height:280px;background:#999"></div></section></div>`
    assert.deepEqual(await runsIn(html), ['beside 280 left'])
    assert.deepEqual(classifyDeadSpace([run(280, { kind: 'beside' })], 1440).over, [])
  })

  it('calls the room under the last content of a short page "tail", and does not report it', async () => {
    const html = `<main data-part="main" style="height:600px"><p style="margin:0">Không tìm thấy bộ thẻ này.</p></main><nav style="position:fixed;bottom:0"><div><a>Học</a></div></nav>`
    assert.deepEqual(await runsIn(html), ['tail 580 main'])
    assert.deepEqual(classifyDeadSpace([run(580, { kind: 'tail' })], 360).over, [])
  })

  it('counts an aria-hidden chart or object as content of its parent, and never measures inside an object', async () => {
    const html = `<figure data-part="chart" style="margin:0"><figcaption>Người học mỗi ngày</figcaption><div aria-hidden="true" style="height:200px"><span>0</span></div></figure>
      <div data-object="" style="height:300px"><p style="margin:0">강릉행 기차표</p></div><footer>after</footer>`
    assert.deepEqual(await runsIn(html), [])
  })

  it('locates a run in an element without data-part by its nearest data-part', async () => {
    const html = `<div data-part="card"><div style="height:200px"><p style="margin:0">x</p></div></div><footer>after</footer>`
    assert.deepEqual(await runsIn(html), ['bottom 180 card > div'])
  })
})
