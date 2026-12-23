import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import { contextOptions, requirePlaywright } from './browser-check.mjs'
import { readFileSync } from 'node:fs'
import { axeScan, collectPhoneMetrics, KEY_MIN_PX, MAX_TYPE_SIZES, phoneFailures, smallTargets, TOUCH_MIN_PX, typeSizes } from './verify-screen-phone.mjs'

const ROOT = resolve(fileURLToPath(import.meta.url), '../..')

describe('SC32 rules', () => {
  it('a tap target under 44 px in either direction is too small', () => {
    assert.equal(TOUCH_MIN_PX, 44)
    const targets = [{ label: 'ok', width: 44, height: 48 }, { label: 'flat', width: 120, height: 36 }, { label: 'thin', width: 40, height: 44 }]
    assert.deepEqual(smallTargets(targets).map((target) => target.label), ['flat', 'thin'])
  })

  it('type sizes are the distinct sizes of interface text, rounded to half a pixel and sorted', () => {
    assert.deepEqual(typeSizes([{ size: 15 }, { size: 22 }, { size: 15.02 }, { size: 14 }, { size: 17.0001 }]), [14, 15, 17, 22])
  })

  it('phoneFailures names the small targets and the type sizes past four', () => {
    assert.equal(MAX_TYPE_SIZES, 4)
    const failures = phoneFailures({ smallTargets: [{ label: 'Đóng', width: 32, height: 32 }], typeSizes: [12, 14, 15, 17, 22] })
    assert.equal(failures.length, 2)
    assert.match(failures[0], /1 tap target\(s\) under 44×44 px \(SC32\): "Đóng" 32×32/)
    assert.match(failures[1], /5 type sizes on the phone \(SC32: at most 4\): 12, 14, 15, 17, 22 px/)
    assert.deepEqual(phoneFailures({ smallTargets: [], typeSizes: [14, 15, 17, 22] }), [])
    assert.deepEqual(phoneFailures({}), [], 'a row measured at a desktop width has neither')
  })
})

describe('collectPhoneMetrics in the browser', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  it('measures every visible control, counting its label and an absolute ::after that widens the hit area', async () => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>
      body { margin: 0; font: 15px sans-serif }
      .big { width: 48px; height: 48px }
      .small { width: 32px; height: 32px; padding: 0 }
      .wide { position: relative; width: 24px; height: 24px; padding: 0 }
      .wide::after { content: ''; position: absolute; inset: -10px }
    </style>
    <button class="big">A</button>
    <button class="small" aria-label="Đóng"></button>
    <button class="wide" aria-label="Thêm"></button>
    <label style="display:block;height:48px;width:200px"><input type="checkbox" style="width:16px;height:16px">Nhớ tôi</label>
    <a href="#" style="display:inline-block;height:20px">Quên mật khẩu</a>
    <button hidden>ẩn</button>`)
    const metrics = await page.evaluate(collectPhoneMetrics)
    assert.deepEqual(smallTargets(metrics.targets).map((target) => target.label), ['Đóng', 'Quên mật khẩu'])
    await page.close()
  })

  // FileField (24.2q): the native input is out of sight; its second label is drawn as a 36 px button that a touch screen widens to 44 with a ::before.
  it('counts the absolute ::before of a label that opens a hidden control', async () => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>
      body { margin: 0; font: 15px sans-serif }
      .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0) }
      .face { position: relative; display: inline-block; height: 36px; width: 120px }
      .grown::before { content: ''; position: absolute; inset-block: -4px; inset-inline: 0 }
    </style>
    <div><input id="a" type="file" class="sr" aria-label="Ảnh"><label for="a" class="face grown">Chọn ảnh</label></div>
    <div><input id="b" type="file" class="sr" aria-label="Tệp"><label for="b" class="face">Chọn tệp</label></div>`)
    const metrics = await page.evaluate(collectPhoneMetrics)
    assert.deepEqual(smallTargets(metrics.targets).map((target) => target.label), ['Tệp'])
    await page.close()
  })

  // hit-overlap (24.2q, defect 2026-12-10-radio-hit-area-40x32): a radio's 44 px layer 12 px from a field took the tap over 2 px of the field.
  it('finds a control whose absolute layer takes the tap over another control, and not one drawn under the other or 4 px away', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 400 } })
    await page.setContent(`<style>
      body { margin: 0; font: 15px sans-serif }
      .row { display: flex; align-items: center; height: 60px }
      .dot { position: relative; width: 16px; height: 16px; padding: 0; border: 0 }
      .dot::after { content: ''; position: absolute; inset: -14px }
      input { height: 44px; width: 200px; border: 1px solid; padding: 0 }
      .raised { position: relative; z-index: 1 }
    </style>
    <div class="row" style="gap:12px"><button class="dot" aria-label="Đáp án 1"></button><input aria-label="Lựa chọn 1"></div>
    <div class="row" style="gap:16px"><button class="dot" aria-label="Đáp án 2"></button><input aria-label="Lựa chọn 2"></div>
    <div class="row" style="gap:12px"><button class="dot" aria-label="Đáp án 3"></button><input class="raised" aria-label="Lựa chọn 3"></div>
    <div class="row" style="gap:12px" inert><button class="dot" aria-label="Đáp án 4"></button><input aria-label="Lựa chọn 4"></div>
    <div style="position:relative;width:240px;height:120px"><a href="#deck" style="display:block;height:120px">Bộ thẻ</a><button class="dot" aria-label="Thao tác" style="position:absolute;top:8px;right:8px"></button></div>
    <div class="row" style="gap:0"><input aria-label="Ô trái" style="width:100px"><button aria-label="Nút sát" style="width:44px;height:44px;padding:0;border:0;position:relative"></button></div>`)
    const { overlaps } = await page.evaluate(collectPhoneMetrics)
    assert.deepEqual(overlaps.map((one) => [one.a, one.b]), [['Đáp án 1', 'Lựa chọn 1']])
    assert.ok(overlaps[0].width >= 1.5 && overlaps[0].width <= 2.5, `the overlap is 2 px wide: ${overlaps[0].width}`)
    assert.match(phoneFailures({ hitOverlaps: overlaps })[0], /1 hit-overlap\(s\).*"Đáp án 1" over "Lựa chọn 1"/)
    await page.close()
  })

  it('reads a fixed frame where it is drawn: an overlap at the foot of a fixed sidebar is found though the page is taller than the viewport (24.2y)', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 400 } })
    await page.setContent(`<style>
      body { margin: 0; font: 15px sans-serif }
      .dot { position: relative; width: 16px; height: 16px; padding: 0; border: 0 }
      .dot::after { content: ''; position: absolute; inset: -14px }
      input { height: 44px; width: 160px; border: 1px solid; padding: 0 }
    </style>
    <nav style="position:fixed;top:0;left:0;width:240px;height:400px;display:flex;flex-direction:column;justify-content:flex-end">
      <div style="display:flex;gap:12px;align-items:center;height:60px"><button class="dot" aria-label="Chân"></button><input aria-label="Ô chân"></div>
    </nav>
    <main style="margin-left:240px;height:1000px"><a href="#m" style="display:block;height:300px">Nội dung</a></main>`)
    const { overlaps } = await page.evaluate(collectPhoneMetrics)
    assert.deepEqual(overlaps.map((one) => [one.a, one.b]), [['Chân', 'Ô chân']])
    assert.equal(await page.evaluate(() => window.scrollY), 0, 'the page is scrolled back')
    await page.close()
  })

  it('leaves out a layer cut off by its scroll box and a control nested in another, below the fold too', async () => {
    const page = await browser.newPage({ viewport: { width: 360, height: 300 } })
    await page.setContent(`<style>
      body { margin: 0; font: 15px sans-serif }
      .dot { position: relative; width: 16px; height: 16px; padding: 0; border: 0 }
      .dot::after { content: ''; position: absolute; inset: -14px }
      input { height: 44px; width: 200px; border: 1px solid; padding: 0 }
    </style>
    <div style="height:900px"></div>
    <div style="display:flex;gap:12px;align-items:center"><div style="overflow:hidden;padding:2px"><button class="dot" aria-label="Kẹp"></button></div><input aria-label="Ô kẹp"></div>
    <div style="display:flex;gap:12px;align-items:center;margin-top:24px"><button class="dot" aria-label="Xa"></button><input aria-label="Ô xa"></div>
    <a href="#" style="display:block;padding:16px">Hàng <button aria-label="Trong">x</button></a>
    <nav style="position:fixed;bottom:0;left:0;right:0;height:64px;display:flex"><a href="#a" style="flex:1">Học</a><a href="#b" style="flex:1">Bộ thẻ</a></nav>
    <a href="#c" style="position:absolute;top:240px;left:0;width:360px;height:120px;display:block">Lớp dưới thanh tab</a>`)
    const { overlaps } = await page.evaluate(collectPhoneMetrics)
    assert.deepEqual(overlaps.map((one) => [one.a, one.b]), [['Xa', 'Ô xa']])
    assert.equal(await page.evaluate(() => window.scrollY), 0, 'the page is scrolled back')
    await page.close()
  })

  // Defect 2026-12-23-hit-overlap-counts-control-behind-popover: a popover is not modal, so the words under its surface stay live in the DOM, but no
  // finger reaches them. An overlap between two controls of the popover itself, and one at its edge over a word still in sight, are still found.
  it('leaves out a control covered by the surface of an open popover, and still finds the overlaps in the popover and past its edge', async () => {
    const page = await browser.newPage({ viewport: { width: 360, height: 400 } })
    await page.setContent(`<style>
      body { margin: 0; font: 15px sans-serif }
      button { padding: 0; border: 0 }
      .word { position: absolute; width: 50px; height: 24px }
      .small { position: absolute; width: 36px; height: 36px }
      .small::before { content: ''; position: absolute; inset: -4px }
      .popover { position: absolute; top: 20px; left: 20px; width: 300px; height: 200px; background: white; z-index: 50 }
    </style>
    <button class="word" style="top:66px;left:74px" aria-label="Từ bị che"></button>
    <button class="word" style="top:126px;left:318px;width:40px" aria-label="Từ còn thấy"></button>
    <div class="popover">
      <button class="small" style="top:40px;left:20px" aria-label="Nhỏ hơn"></button>
      <button class="small" style="top:100px;left:263px" aria-label="Sát mép"></button>
      <button class="small" style="top:150px;left:20px" aria-label="Gọn"></button>
      <button style="position:absolute;top:150px;left:58px;width:36px;height:36px;z-index:-1" aria-label="Vừa"></button>
    </div>`)
    const { overlaps } = await page.evaluate(collectPhoneMetrics)
    assert.deepEqual(overlaps.map((one) => [one.a, one.b]).sort(), [['Gọn', 'Vừa'], ['Sát mép', 'Từ còn thấy']])
    await page.close()
  })

  it('does not size a word inside a sentence marked data-hit="inline", and still finds a layer on such a word that covers the line above', async () => {
    const page = await browser.newPage({ viewport: { width: 360, height: 400 } })
    await page.setContent(`<style>
      body { margin: 0; font: 17px/30px sans-serif }
      button { font: inherit; padding: 0; border: 0; background: none; display: inline; position: relative }
      .grown::before { content: ''; position: absolute; inset-block: -10px; inset-inline: 0 }
    </style>
    <p><button data-hit="inline">기차표</button> 한 장을 샀어요.<br><button data-hit="inline">바다</button>가 보였어요.</p>
    <p><button data-hit="inline">기차표</button> 한 장을 샀어요.<br><button data-hit="inline" class="grown">바다</button>가 보였어요.</p>`)
    const { targets, overlaps } = await page.evaluate(collectPhoneMetrics)
    assert.deepEqual(targets, [])
    assert.deepEqual(overlaps.map((one) => [one.a, one.b]), [['바다', '기차표']])
    await page.close()
  })

  // 24.2r (Lead 2026-12-10): a key of the Hangul keyboard is held to the WCAG 2.5.8 floor (24), not 44; any other button in the dock, and a key-like
  // button outside it, keeps 44; a key under 24 still fails.
  it('holds a key of the Hangul keyboard to 24 px and every other control to 44', async () => {
    assert.equal(KEY_MIN_PX, 24)
    // collectPhoneMetrics runs in the page and cannot read KEY_MIN_PX: the floor it writes must be the same number (d2, Lead 2026-12-10).
    const source = readFileSync(new URL('./verify-screen-phone.mjs', import.meta.url), 'utf8')
    assert.match(source, new RegExp(`key \\? \\{ min: ${KEY_MIN_PX} \\}`))
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>body { margin: 0 } button { padding: 0; position: relative } .k::before { content: ''; position: absolute; inset: -2px }</style>
    <div data-hangul-keyboard>
      <button data-key="key" class="k" style="width:28px;height:44px" aria-label="ㅂ"></button>
      <button data-key="key-number" class="k" style="width:28px;height:32px" aria-label="1"></button>
      <button data-key="key" style="width:20px;height:44px" aria-label="ㅈ"></button>
      <button style="width:36px;height:36px" aria-label="Ẩn"></button>
    </div>
    <button data-key="key" style="width:28px;height:44px" aria-label="Ngoài"></button>`)
    const metrics = await page.evaluate(collectPhoneMetrics)
    assert.deepEqual(smallTargets(metrics.targets).map((target) => target.label), ['ㅈ', 'Ẩn', 'Ngoài'])
    assert.match(phoneFailures({ smallTargets: smallTargets(metrics.targets) })[0], /"ㅈ" 20×44 \(key, floor 24\)/)
    await page.close()
  })

  // Defect 2026-12-10-phone-check-counts-hidden-form-input: Base UI's Select and Checkbox keep a form input that no one can touch or tab to.
  it('skips a control that is both aria-hidden and out of the tab order (a form input of Base UI), but still measures a visible tabindex -1 button', async () => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>body { margin: 0; font: 15px sans-serif }</style>
    <input aria-hidden="true" tabindex="-1" style="position:absolute;width:1px;height:1px;opacity:0">
    <span aria-hidden="true"><input tabindex="-1" style="width:1px;height:1px"></span>
    <button tabindex="-1" style="width:32px;height:32px;padding:0" aria-label="Lùi"></button>`)
    const metrics = await page.evaluate(collectPhoneMetrics)
    assert.deepEqual(smallTargets(metrics.targets).map((target) => target.label), ['Lùi'])
    await page.close()
  })

  it('does not count the value of a select trigger as interface text, as it does not count an input', async () => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>body { margin: 0 }</style>
    <p style="font-size:15px">Nhãn</p>
    <button data-slot="select-trigger" style="width:200px;height:52px"><span style="font-size:16px">Tiếng Hàn</span></button>`)
    const metrics = await page.evaluate(collectPhoneMetrics)
    assert.deepEqual(typeSizes(metrics.textSizes), [15])
    await page.close()
  })

  // Owner 2026-12-10: chips and `sm` buttons keep the concept's look and grow their hit area to 44 on touch screens (`pointer-coarse:`, a pseudo-element).
  it('on the phone context (touch), a hit area grown by a centred, translated ::after under pointer: coarse counts; without touch it does not', async () => {
    const html = `<style>
      body { margin: 0; padding: 40px }
      .chip { position: relative; display: inline-block; height: 28px; width: 60px; padding: 0 }
      @media (pointer: coarse) { .chip::after { content: ''; position: absolute; width: 44px; height: 44px; left: 50%; top: 50%; transform: translate(-50%, -50%) } }
    </style><button class="chip" aria-label="Chip"></button>`
    const phone = await browser.newContext(contextOptions({ width: 360, mode: 'light' }))
    const touch = await phone.newPage()
    await touch.setContent(html)
    assert.equal(await touch.evaluate(() => matchMedia('(pointer: coarse)').matches), true, 'the phone context is a touch screen')
    assert.deepEqual(smallTargets((await touch.evaluate(collectPhoneMetrics)).targets), [])
    await phone.close()
    const desktop = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await desktop.setContent(html)
    assert.deepEqual(smallTargets((await desktop.evaluate(collectPhoneMetrics)).targets).map((target) => target.label), ['Chip'])
    await desktop.close()
  })

  it('a control below the first view is measured where it is, and the page is scrolled back to the top', async () => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<style>body{margin:0} .b{position:relative;width:30px;height:30px;padding:0} .b::after{content:'';position:absolute;inset:-8px}</style>
      <div style="height:1500px"></div><button class="b" aria-label="Xa"></button><div style="height:1500px"></div>`)
    assert.deepEqual(smallTargets((await page.evaluate(collectPhoneMetrics)).targets), [])
    assert.equal(await page.evaluate(() => scrollY), 0)
    await page.close()
  })

  it('skips the focus guards Base UI puts around an open menu (1 px, clipped, hidden from assistive tech; defect 2026-12-10-verify-screen-counts-base-ui-focus-guards-as-tap-targets)', async () => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    const guard = '<span aria-hidden="true" tabindex="0" data-base-ui-focus-guard="" style="clip-path:inset(50%);overflow:hidden;position:fixed;width:1px;height:1px"></span>'
    await page.setContent(`${guard}<div role="menu"><div role="menuitem" tabindex="-1" style="height:44px;width:200px">Sửa</div></div>${guard}<button style="width:30px;height:30px">x</button>`)
    const labels = smallTargets((await page.evaluate(collectPhoneMetrics)).targets).map((target) => target.label)
    assert.deepEqual(labels, ['x'])
    await page.close()
  })

  it('skips the screen-reader-only Dismiss button of an open Base UI combobox (1 px, clip-path inset 50%, no tab stop) and still counts a small visible one', async () => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    const dismiss = '<span role="button" aria-label="Dismiss" style="clip-path:inset(50%);overflow:hidden;position:absolute;width:1px;height:1px;margin:-1px"></span>'
    await page.setContent(`<div style="position:relative">${dismiss}<div role="listbox"><div role="option" tabindex="-1" style="height:44px;width:200px">An</div></div></div><span role="button" style="display:inline-block;width:30px;height:30px">x</span>`)
    const labels = smallTargets((await page.evaluate(collectPhoneMetrics)).targets).map((target) => target.label)
    assert.deepEqual(labels, ['x'])
    await page.close()
  })

  it('leaves the Base UI focus guards out of axe and keeps the rule for any other focusable hidden element (defect 2026-12-10-verify-screen-counts-base-ui-focus-guards-as-tap-targets)', async () => {
    const require = createRequire(join(ROOT, 'apps/web/package.json'))
    const AxeBuilder = require('@axe-core/playwright').default
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await context.newPage()
    const guard = '<span aria-hidden="true" tabindex="0" data-base-ui-focus-guard="" style="clip-path:inset(50%);overflow:hidden;position:fixed;width:1px;height:1px"></span>'
    await page.setContent(`<html lang="vi"><head><title>t</title></head><body><main>${guard}<div role="menu" aria-label="Menu"><div role="menuitem" tabindex="-1">Sửa</div></div>${guard}</main></body></html>`)
    assert.deepEqual((await axeScan(AxeBuilder, page)).violations.map((violation) => violation.id), [])
    await page.setContent(`<html lang="vi"><head><title>t</title></head><body><main><span aria-hidden="true" tabindex="0">x</span></main></body></html>`)
    assert.deepEqual((await axeScan(AxeBuilder, page)).violations.map((violation) => violation.id), ['aria-hidden-focus'])
    await context.close()
  })

  it('counts the type sizes of interface text, not of objects, inputs or the tab bar', async () => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(`<h1 style="font-size:22px">Học</h1><h2 style="font-size:17px">Hôm nay</h2><p style="font-size:15px">Chữ</p><small style="font-size:14px">Phụ</small>
      <div data-object><span style="font-size:40px">사과</span></div>
      <input value="gõ" style="font-size:16px"><textarea style="font-size:16px">x</textarea>
      <nav data-chrome="tabs"><a href="#" style="font-size:12px">Bộ thẻ</a></nav>
      <svg><text style="font-size:11px">1</text></svg>`)
    const metrics = await page.evaluate(collectPhoneMetrics)
    assert.deepEqual(typeSizes(metrics.textSizes), [14, 15, 17, 22])
    await page.close()
  })
})
