#!/usr/bin/env node
// Captures the Fill game's Hangul keyboard through its whole lifecycle (dev and e2e builds only, fixtures never reach the app):
//   node scripts/verify-fill-keyboard.mjs <outDir>
// Needs a build made with VITE_E2E=1 (node scripts/e2e-build.mjs) served by `vite preview --outDir dist-e2e --port 4173`. It seeds a Korean deck (library seed + three cards),
// opens its review (the game picker, then Điền), and writes one PNG per state: empty, typed, shift (keys only), pressed (key preview), long-press Backspace, hidden, reopened, checking, wrong,
// revealed, correct, next question, for phones (360x640, 360x800, 390x844, 430x932; touch) and desktops (1280x720, 1440x900, 1920x1080; mouse), light and dark. For
// 360x800 it also prints the contrast of the keys, the layout boxes through typing / checking / wrong (the feedback dock must not move anything) and the long-press result.
// The owner asked for the extra widths on 2026-11-29; the repo's reference widths are 360 and 1920.
import { mkdirSync } from 'node:fs'
import { browserLaunchOptions, requirePlaywright } from './browser-check.mjs'
import { fakeSession, librarySeed } from './verify-screen.mjs'
import { SESSION_KEY, USER_ID } from './home-fixture.mjs'
const { chromium } = requirePlaywright()
const [out] = process.argv.slice(2)
const base = 'http://localhost:4173'
const PHONES = [[360, 640], [360, 800], [390, 844], [430, 932]]
const DESKTOPS = [[1280, 720], [1440, 900], [1920, 1080]]
mkdirSync(out, { recursive: true })
const b = await chromium.launch(browserLaunchOptions())
async function open(width, height, scheme) {
  const touch = width < 800
  const ctx = await b.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2, serviceWorkers: 'block', colorScheme: scheme })
  const page = await ctx.newPage()
  await page.route(/supabase\.co|powersync\.journeyapps\.com/, (r) => r.abort('internetdisconnected'))
  await page.route(/rpc\/fc_accounts_list_my_permissions/, (r) => r.fulfill({ json: [] }))
  await page.addInitScript(([k, v]) => { localStorage.setItem(k, v) }, [SESSION_KEY, JSON.stringify(fakeSession())])
  await page.goto(`${base}/study`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__studybloomE2E !== undefined)
  const stamp = '2026-01-01T00:00:00.000Z'
  const deck = '00000000-0000-4000-8000-00000000d0a1'
  const st = [...librarySeed(), ["INSERT INTO languages (id, code, name, text_direction) VALUES ('9', 'ko', 'Korean', 'ltr')", []],
    ["INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES (?, ?, 9, 1, 'Korean basics', '', 0, ?, ?)", [deck, USER_ID, stamp, stamp]]]
  ;[['한국어', 'Korean'], ['학교', 'school'], ['친구', 'friend']].forEach(([w, m], i) => {
    const id = `00000000-0000-4000-8000-0000000c9${String(i).padStart(3, '0')}`
    st.push(['INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [id, USER_ID, deck, stamp, stamp]])
    st.push(["INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'first', ?, ?, ?)", [id.replace('0000000c', '0000001b'), USER_ID, id, w, stamp, stamp]])
    st.push(["INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'second', ?, ?, ?)", [id.replace('0000000c', '0000002c'), USER_ID, id, m, stamp, stamp]])
    st.push(['INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at) VALUES (?, ?, (SELECT id FROM srs_boxes WHERE position = 1), 1, 1, 0, ?, ?, ?)', [id, USER_ID, '2025-12-01T03:00:00.000Z', stamp, stamp]])
  })
  st.push(['INSERT INTO user_preferences (id, owner_id, key, value, changed_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)', ['00000000-0000-4000-8000-0000000e0001', USER_ID, 'review.last_game', JSON.stringify('fill'), stamp, stamp, stamp]])
  await page.evaluate(async (list) => { for (const [s, v] of list) await window.__studybloomE2E.execute(s, v) }, st)
  await page.waitForTimeout(1500)
  // The review opens on its game picker (24.2r: the deck page has no "Ôn ngay" any more): pick Điền, then start it.
  await page.goto(`${base}/decks/${deck}/review`, { waitUntil: 'load' })
  await page.waitForTimeout(2000)
  const tapOrClick = async (locator) => { await locator.tap().catch(() => locator.click()) }
  await tapOrClick(page.getByText('Điền', { exact: true }).locator('visible=true').first())
  await page.waitForTimeout(300)
  await tapOrClick(page.getByRole('button', { name: 'Bắt đầu với Điền' }))
  await page.waitForTimeout(2200)
  return { ctx, page }
}


const colours = (page) => page.evaluate(() => {
  const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d', { willReadFrequently: true })
  const rgb = (css) => { g.clearRect(0, 0, 1, 1); g.fillStyle = '#000'; g.fillStyle = css; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]] }
  const lum = ([r, g2, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g2) + 0.0722 * f(b) }
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100 }
  const bg = (e) => rgb(getComputedStyle(e).backgroundColor)
  const fg = (e) => rgb(getComputedStyle(e).color)
  const dock = document.querySelector('[data-hangul-keyboard]')
  // data-key is the key's Button variant (components/ui/button.tsx key, key-number, key-modifier; 24.2r).
  const key = (k) => document.querySelector(`[data-key="${k}"]`)
  const named = (name) => [...document.querySelectorAll('button')].find((e) => e.getAttribute('aria-label') === name || e.textContent.trim() === name)
  const out = {}
  out.surface_vs_char = ratio(bg(dock), bg(key('key')))
  out.surface_vs_number = ratio(bg(dock), bg(key('key-number')))
  out.surface_vs_modifier = ratio(bg(dock), bg(key('key-modifier')))
  out.char_text = ratio(bg(key('key')), fg(key('key')))
  out.modifier_icon = ratio(bg(key('key-modifier')), fg(named('Xoá một nét').querySelector('svg')))
  out.space_label = ratio(bg(named('Dấu cách')), fg(named('Dấu cách')))
  const help = named('Trợ giúp'); const chk = named('Kiểm tra')
  out.help_text = ratio(bg(help), fg(help)); out.check_text = ratio(bg(chk), fg(chk))
  const sh = named('Chữ đôi')
  out.shift = { pressed: sh.getAttribute('aria-pressed'), icon_vs_bg: ratio(bg(sh), fg(sh.querySelector('svg'))) }
  return out
})
const press = async (page, name) => { const k = page.getByRole('button', { name, exact: true }); await k.tap().catch(() => k.click()) }
const typeJamo = async (page, jamo) => { for (const j of jamo) await press(page, j) }
const rects = (page) => page.evaluate(() => {
  // The game card and the field above the dock: neither may move when the feedback takes the keys' place.
  const panels = [...document.querySelectorAll('[data-part="focusmain/fc"], [data-part="focusmain/field"]')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)] })
  const dock = document.querySelector('[data-hangul-keyboard], [data-feedback-dock]'); const d = dock ? dock.getBoundingClientRect() : null
  return { panels, dock: d ? [Math.round(d.top), Math.round(d.bottom)] : null }
})
// The feedback mark's icon must sit at the centre of its circle (defect 2026-11-29-feedback-mark-icon-not-centred): offset of the icon's centre from the circle's, in px.
const markOffset = (page) => page.evaluate(() => {
  const m = document.querySelector('[data-feedback-mark]'); if (!m) return null
  const a = m.getBoundingClientRect(); const i = m.querySelector('svg').getBoundingClientRect()
  return { x: Math.round((i.left + i.width / 2) - (a.left + a.width / 2)), y: Math.round((i.top + i.height / 2) - (a.top + a.height / 2)) }
})
const measures = []
for (const scheme of ['light', 'dark']) {
  for (const [w, h] of PHONES) {
    const { ctx, page } = await open(w, h, scheme)
    const tag = `${w}x${h}-${scheme}`
    await page.screenshot({ path: `${out}/final-empty-${tag}.png` })
    if (w === 360 && h === 800) {
      measures.push(`${tag} contrast (default): ${JSON.stringify(await colours(page))}`)
      await press(page, 'Chữ đôi'); await page.waitForTimeout(200)
      measures.push(`${tag} contrast (Shift on): ${JSON.stringify((await colours(page)).shift)}`)
      await press(page, 'Chữ đôi'); await page.waitForTimeout(150)
    }
    await typeJamo(page, ['ㅎ', 'ㅏ', 'ㄴ', 'ㄱ', 'ㅜ', 'ㄱ'])
    await page.waitForTimeout(250)
    await page.screenshot({ path: `${out}/final-typed-${tag}.png` })
    if (w === 360 && h === 800) {
      await press(page, 'Chữ đôi'); await page.waitForTimeout(150)
      await page.getByRole('group', { name: 'Bàn phím tiếng Hàn' }).screenshot({ path: `${out}/final-shift-${tag}.png` })
      await press(page, 'Chữ đôi'); await page.waitForTimeout(150)
      const key = page.getByRole('button', { name: 'ㅅ', exact: true }); const box = await key.boundingBox()
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.waitForTimeout(160)
      await page.screenshot({ path: `${out}/final-pressed-${tag}.png` })
      await page.mouse.up(); await page.waitForTimeout(150)
      // long-press Backspace
      await typeJamo(page, ['ㅇ', 'ㅓ', 'ㅅ', 'ㅏ'])
      const before = await page.getByRole('textbox').inputValue()
      const bs = page.getByRole('button', { name: 'Xoá một nét', exact: true }); const bb = await bs.boundingBox()
      await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await page.mouse.down(); await page.waitForTimeout(900)
      await page.screenshot({ path: `${out}/final-longpress-${tag}.png` })
      const during = await page.getByRole('textbox').inputValue()
      await page.mouse.up(); await page.waitForTimeout(300)
      const after = await page.getByRole('textbox').inputValue(); await page.waitForTimeout(500)
      measures.push(`${tag} long-press backspace: before=${before} during-hold=${during} after-release=${after} (stable after release: ${after === (await page.getByRole('textbox').inputValue())})`)
      // hide / reopen by hand
      await page.getByRole('button', { name: 'Ẩn bàn phím tiếng Hàn' }).tap(); await page.waitForTimeout(250)
      await page.screenshot({ path: `${out}/final-hidden-${tag}.png` })
      await page.getByRole('button', { name: 'Hiện bàn phím tiếng Hàn' }).tap(); await page.waitForTimeout(250)
      await page.screenshot({ path: `${out}/final-reopened-${tag}.png` })
      // clear, then a wrong answer through the whole lifecycle
      for (let i = 0; i < 12; i += 1) await press(page, 'Xoá một nét')
      await typeJamo(page, ['ㅎ', 'ㅏ', 'ㄴ', 'ㄱ', 'ㅜ', 'ㄱ'])
      const rTyping = await rects(page)
      await page.getByRole('button', { name: 'Kiểm tra', exact: true }).tap(); await page.waitForTimeout(110)
      // There is no separate "checking" step since 24.2r (the check is at once); the shot is kept so the set stays the same.
      await page.screenshot({ path: `${out}/final-checking-${tag}.png` })
      const rChecking = await rects(page)
      await page.waitForTimeout(1700)
      await page.screenshot({ path: `${out}/final-wrong-${tag}.png` })
      const rWrong = await rects(page)
      measures.push(`${tag} wrong mark offset: ${JSON.stringify(await markOffset(page))}`)
      measures.push(`${tag} layout: typing=${JSON.stringify(rTyping)} checking=${JSON.stringify(rChecking)} wrong=${JSON.stringify(rWrong)}`)
    }
    await ctx.close()
    if (w === 360 && h === 800) {
      // a correct answer, then the next question
      const o = await open(w, h, scheme)
      await typeJamo(o.page, ['ㅎ', 'ㅏ', 'ㄴ', 'ㄱ', 'ㅜ', 'ㄱ', 'ㅇ', 'ㅓ'])
      await o.page.getByRole('button', { name: 'Kiểm tra', exact: true }).tap(); await o.page.waitForTimeout(180)
      await o.page.screenshot({ path: `${out}/final-correct-${tag}.png` })
      measures.push(`${tag} correct mark offset: ${JSON.stringify(await markOffset(o.page))}`)
      await o.page.waitForTimeout(2600)
      await o.page.screenshot({ path: `${out}/final-next-${tag}.png` })
      await o.ctx.close()
      const r = await open(w, h, scheme)
      await r.page.getByRole('button', { name: 'Trợ giúp', exact: true }).tap(); await r.page.waitForTimeout(400)
      await r.page.screenshot({ path: `${out}/final-revealed-${tag}.png` })
      measures.push(`${tag} revealed mark offset: ${JSON.stringify(await markOffset(r.page))}`)
      await r.ctx.close()
    }
  }
  for (const [w, h] of DESKTOPS) {
    const { ctx, page } = await open(w, h, scheme)
    const tag = `${w}x${h}-${scheme}`
    await page.screenshot({ path: `${out}/final-desktop-closed-${tag}.png` })
    await page.getByRole('button', { name: 'Hiện bàn phím tiếng Hàn' }).click(); await page.waitForTimeout(250)
    await typeJamo(page, ['ㅎ', 'ㅏ', 'ㄴ'])
    await page.screenshot({ path: `${out}/final-desktop-open-${tag}.png` })
    await ctx.close()
  }
}
console.log(measures.join('\n'))
await b.close()
