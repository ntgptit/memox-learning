import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'

import { requirePlaywright } from './browser-check.mjs'
import { collectCoveredText, coveredTextFailures } from './verify-screen-covered-text.mjs'

describe('covered text rule', () => {
  it('names the control and the text it covers', () => {
    const failures = coveredTextFailures({ coveredText: [{ control: 'Thử lại', text: 'Không tải được. Thử lại sau ít phút.', width: 38, height: 18 }] })
    assert.deepEqual(failures, ['1 text line(s) under a control (the control is drawn over the text): "Thử lại" over "Không tải được. Thử lại sau ít phút." 38×18'])
    assert.deepEqual(coveredTextFailures({ coveredText: [] }), [])
    assert.deepEqual(coveredTextFailures({}), [], 'an overflow-only row measures nothing')
  })
})

describe('collectCoveredText in the browser', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  const coveredIn = async (html, width = 360) => {
    const page = await browser.newPage({ viewport: { width, height: 800 } })
    await page.setContent(`<body style="margin:0;font:15px/20px sans-serif">${html}</body>`)
    const covered = await page.evaluate(collectCoveredText)
    await page.close()
    return covered
  }

  // The shape of the shadcn Alert with an AlertAction (24.2x): the action is absolute at the top right and the padding kept for it is narrower than
  // the button, so the description runs under the button.
  const alert = (padding) => `
    <div role="alert" style="box-sizing:border-box;position:relative;width:328px;margin:16px;padding:12px ${padding}px 12px 16px;border:1px solid">
      <div>Không mở được lượt làm bài</div>
      <div>Không tải được. Thử lại sau ít phút.</div>
      <div style="position:absolute;top:10px;right:12px"><button style="width:96px;height:32px;margin:0">Thử lại</button></div>
    </div>`

  it('finds a text line that a control is drawn over (the Alert action over its description)', async () => {
    const covered = await coveredIn(alert(72))
    assert.ok(covered.length >= 1, JSON.stringify(covered))
    assert.equal(covered[0].control, 'Thử lại')
    assert.match(covered.map((one) => one.text).join(' | '), /Không/)
  })

  it('leaves text clear of every control alone (the padding keeps the action apart)', async () => {
    assert.deepEqual(await coveredIn(alert(120)), [])
  })

  it('leaves the text of a row alone under an empty, see-through link that opens the whole row, and still finds one that draws something', async () => {
    const row = (style, inside = '') => `
      <div style="position:relative;width:328px;padding:12px">
        <a href="#" aria-labelledby="t" style="position:absolute;inset:0;${style}">${inside}</a>
        <span id="t">Chương 1</span> <span>81 phút đọc</span>
      </div>`
    assert.deepEqual(await coveredIn(row('')), [])
    assert.ok((await coveredIn(row('background:white'))).length >= 1, 'a filled link hides the text')
    assert.ok((await coveredIn(row('', 'Mở'))).length >= 1, 'a link with its own text is drawn over the text')
  })

  // The band of /notifications from 768 px (defect 2026-12-23-notifications-heading-squeezed-by-actions): the action group is as wide as the row and
  // does not shrink, so the text column (flex: 1 1 0%, min-width: 0) is 0 px wide. Its text is still drawn, one word a line, under the button.
  const band = (actions) => `
    <div style="display:flex;align-items:flex-end;gap:8px;width:720px;margin:16px">
      <div style="flex:1 1 0%;min-width:0"><p style="margin:0">2 thông báo chưa đọc</p></div>
      <div style="${actions}"><button style="height:36px;margin:0">Đánh dấu tất cả đã đọc</button></div>
    </div>`

  it('finds text drawn out of a column squeezed to 0 px wide (the box is empty, the words are not)', async () => {
    const covered = await coveredIn(band('width:100%;flex-shrink:0'), 768)
    assert.ok(covered.length >= 1, JSON.stringify(covered))
    assert.equal(covered[0].control, 'Đánh dấu tất cả đã đọc')
    assert.equal(covered[0].text, '2 thông báo chưa đọc')
  })

  it('leaves the same band alone when the action group is only as wide as its buttons', async () => {
    assert.deepEqual(await coveredIn(band('flex-shrink:0'), 768), [])
  })

  it('leaves the page under an open popup (menu, listbox, dialog) alone, and still finds text a control covers inside the popup (24.2y)', async () => {
    const covered = await coveredIn(`
      <h1 style="margin:0;font-size:32px;line-height:40px">Từ vựng tiếng Anh giao tiếp hằng ngày</h1>
      <div role="menu" style="position:absolute;top:8px;left:40px;width:240px;background:white">
        <div role="menuitem" tabindex="-1" style="height:40px">Kiểm tra</div>
        <p style="margin:0">Ghi chú trong menu</p>
        <button style="position:relative;top:-20px;width:200px;height:20px;padding:0;border:0">Đè ghi chú</button>
      </div>`, 1440)
    assert.deepEqual(covered.map((one) => [one.control, one.text]), [['Đè ghi chú', 'Ghi chú trong menu']])
  })

  it('reads a fixed frame where it is drawn: a page taller than the viewport does not shift its sidebar (admin, /admin/stories/comments)', async () => {
    const covered = await coveredIn(`
      <nav style="position:fixed;top:0;left:0;width:240px;height:800px;display:flex;flex-direction:column">
        <div style="flex:1;min-height:0;overflow:auto"><div style="height:740px"></div><a href="#" style="display:block;height:40px">Gói Premium</a></div>
        <a href="#" style="display:block;height:40px">Trang học</a>
      </nav>
      <main style="margin-left:240px;height:830px">Nội dung</main>`, 1440)
    assert.deepEqual(covered, [])
  })

  it('leaves out the text of the control itself, its label, a control under a modal, a hidden control, a sticky bar over the page, a visually hidden heading and text cut off by its box', async () => {
    const covered = await coveredIn(`
      <button style="width:200px;height:44px">Lưu thay đổi</button>
      <label style="display:block;position:relative;height:44px"><input type="checkbox" style="position:absolute;left:0;top:0;margin:0;width:200px;height:44px;opacity:0.5">Nhớ tôi</label>
      <p style="margin:0">Dòng dưới nút ẩn</p>
      <button style="position:relative;top:-20px;visibility:hidden">Ẩn</button>
      <div inert><p style="margin:0">Dưới hộp thoại</p><button style="position:relative;top:-20px">Nút dưới hộp thoại</button></div>
      <div style="position:relative"><h1 style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;margin:0">Đề luyện Nghe tuần 6</h1><a href="#" style="display:inline-block;width:200px;height:44px">Đề thi</a></div>
      <div style="height:20px;overflow:hidden"><p style="margin:0">Dòng một</p><p style="margin:0">Dòng hai bị cắt</p></div><button style="width:200px;height:20px;padding:0;border:0">Ở dưới phần bị cắt</button>
      <p style="margin:0 0 600px">Nội dung dài của trang</p>
      <p style="margin:0">Dòng cuối trang ở mép dưới</p>
      <div style="position:fixed;bottom:0;left:0;right:0;height:64px"><button style="width:100%;height:64px">Bắt đầu</button></div>`)
    assert.deepEqual(covered, [])
  })
})
