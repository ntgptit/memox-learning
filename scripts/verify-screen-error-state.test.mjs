import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { requirePlaywright } from './browser-check.mjs'
import { collectErrorBlocks, errorStateFailures, errorStateWarnings, TOAST_COVER_SHARE } from './verify-screen-error-state.mjs'

describe('error state rules', () => {
  const alert = { kind: 'alert', text: 'Không mở được lượt làm bài', cover: 0.1 }

  it('an error block in the data state (or a run without a seed) fails the row', () => {
    assert.deepEqual(errorStateFailures({ state: 'data', errorBlocks: [alert] }), ['the data state shows an error block (alert): "Không mở được lượt làm bài"; measure a page with data, or pass --expect-error yes'])
    assert.equal(errorStateFailures({ state: '', errorBlocks: [alert] }).length, 1)
    assert.deepEqual(errorStateFailures({ state: 'data', errorBlocks: [] }), [])
    assert.deepEqual(errorStateFailures({ state: 'data' }), [], 'an overflow-only row measures no error block')
  })

  it('the empty state may show an error block: a warning, never a failure', () => {
    assert.deepEqual(errorStateFailures({ state: 'empty', errorBlocks: [alert] }), [])
    assert.deepEqual(errorStateWarnings({ state: 'empty', errorBlocks: [alert] }), ['the empty state shows an error block (alert): "Không mở được lượt làm bài"'])
  })

  it('a passing error toast does not count; one that covers the screen does', () => {
    assert.equal(TOAST_COVER_SHARE, 0.5)
    assert.deepEqual(errorStateFailures({ state: 'data', errorBlocks: [{ kind: 'toast', text: 'Lỗi', cover: 0.08 }] }), [])
    assert.equal(errorStateFailures({ state: 'data', errorBlocks: [{ kind: 'toast', text: 'Lỗi', cover: 0.6 }] }).length, 1)
  })

  it('--expect-error yes turns the rule round: the page must show an error block (a 404 page measured on purpose)', () => {
    assert.deepEqual(errorStateFailures({ state: '', expectError: true, errorBlocks: [{ kind: 'not-found', text: 'Không tìm thấy trang', cover: 0.4 }] }), [])
    assert.deepEqual(errorStateFailures({ state: '', expectError: true, errorBlocks: [] }), ['--expect-error yes, but the page shows no error block (role=alert, data-state="error" or the 404 page)'])
  })
})

describe('collectErrorBlocks in the browser', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  const blocksOf = async (html) => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<body style="margin:0;font:15px sans-serif">${html}</body>`)
    const blocks = await page.evaluate(collectErrorBlocks)
    await page.close()
    return blocks
  }

  it('finds a destructive Alert, a bare role=alert with text, a data-state="error" block and the 404 page', async () => {
    const blocks = await blocksOf(`
      <div data-slot="alert" data-variant="destructive" role="alert"><div>Không mở được lượt làm bài</div><div>Không tải được.</div></div>
      <p role="alert">Không phát được âm thanh</p>
      <section data-state="error"><h2>Không tải được</h2></section>
      <main data-state="not-found"><h1>Không tìm thấy trang</h1></main>`)
    assert.deepEqual(blocks.map((block) => block.kind), ['alert', 'alert', 'error-state', 'not-found'])
    assert.match(blocks[0].text, /^Không mở được lượt làm bài/)
  })

  it('leaves out a default (information) Alert, an empty role=alert, a hidden one and a field error placeholder', async () => {
    const blocks = await blocksOf(`
      <div data-slot="alert" data-variant="default" role="alert"><div>Bạn đang ngoại tuyến</div></div>
      <div role="alert"></div>
      <p role="alert" hidden>Lỗi</p>
      <p role="alert" style="display:none">Lỗi</p>`)
    assert.deepEqual(blocks, [])
  })

  it('reads an error toast as a toast with the share of the viewport it covers', async () => {
    const blocks = await blocksOf(`<div data-slot="toast-viewport"><div data-slot="toast" data-type="error" role="alert" style="position:fixed;bottom:0;left:0;width:360px;height:80px">Không lưu được</div></div>`)
    assert.equal(blocks.length, 1)
    assert.equal(blocks[0].kind, 'toast')
    assert.ok(Math.abs(blocks[0].cover - 0.1) < 0.01, `cover ${blocks[0].cover}`)
  })
})
