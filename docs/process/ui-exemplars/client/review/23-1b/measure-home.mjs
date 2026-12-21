// Đo chữ màn Học (/study) ở khung của Galaxy S23 Ultra (384×824 px CSS), cùng lưới pixel với ảnh chủ dự án gửi (rộng 508 px).
// Dùng cho WP 23.1b: số đo trước và sau thang chữ B. Xoá cùng thư mục review/23-1b khi WP merge.
//
// Chạy (từ gốc repo, cần preview của bản build e2e đang chạy):
//   cd apps/web && VITE_E2E=1 pnpm exec vite build --outDir dist-e2e && pnpm exec vite preview --outDir dist-e2e --port 4173 --strictPort &
//   node docs/process/ui-exemplars/client/review/23-1b/measure-home.mjs <thư mục ra> [--base http://localhost:4173]
// Ra: <thư mục ra>/first-screen.png, full.png (cả trang, thanh tab đặt cuối trang), text.json (mọi đoạn chữ), summary.json (số đo tóm tắt).
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../../..')
const { chromium } = createRequire(resolve(ROOT, 'apps/web/package.json'))('@playwright/test')
const { fakeSession, examSeed } = await import(pathToFileURL(resolve(ROOT, 'scripts/verify-screen.mjs')).href)

const USER_ID = '00000000-0000-4000-8000-000000000001'
const SESSION_KEY = 'sb-zrzibcjffwozemjlmdcp-auth-token'
const args = process.argv.slice(2)
const out = args[0] ?? 'measure-out'
const base = args.includes('--base') ? args[args.indexOf('--base') + 1] : 'http://localhost:4173'
mkdirSync(out, { recursive: true })

/** Ba bộ thẻ tiếng Hàn như ảnh của chủ dự án (20, 10, 10 thẻ đến hạn). */
function koreanSeed() {
  const DAY = 86_400_000
  const stamp = '2026-01-01T00:00:00.000Z'
  const s = [
    ["INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'ko', 'Korean', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr')", []],
    ["INSERT INTO study_games (id, code, sort_order) VALUES ('1','review',1),('2','match',2),('3','guess',3),('4','recall',4),('5','fill',5)", []],
  ]
  ;[0, 1, 2, 3, 4, 5, 6, 7, 100].forEach((position, index) => {
    const interval = position >= 1 && position <= 7 ? [1, 2, 3, 7, 14, 30, 90][position - 1] * DAY : 0
    s.push(["INSERT INTO srs_boxes (id, owner_id, position, review_interval_ms, progress_percent, wrong_answer_action, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'move_to_first_box', ?, ?)", [`00000000-0000-4000-8000-0000000001${String(index).padStart(2, '0')}`, USER_ID, position, interval, Math.floor((index * 100) / 8), stamp, stamp]])
  })
  s.push(['INSERT INTO study_settings (id, owner_id, shuffle_cards, window_size) VALUES (?, ?, 0, 5)', [USER_ID, USER_ID]])
  const decks = [
    ['00000000-0000-4000-8000-00000000d001', '감정 표현', 32, 20, [['섭섭하다', 'buồn lòng'], ['부담스럽다', 'nặng nề, ngại'], ['불만스럽다', 'bất mãn'], ['짜증스럽다', 'bực bội']]],
    ['00000000-0000-4000-8000-00000000d002', 'korean_flashcards_TOPIK_II', 100, 10, [['사회', 'xã hội'], ['현상', 'hiện tượng'], ['원인', 'nguyên nhân']]],
    ['00000000-0000-4000-8000-00000000d003', 'topik2_vocab', 60, 10, [['빈부', 'giàu nghèo'], ['많다', 'nhiều']]],
  ]
  let n = 0
  decks.forEach(([id, name, total, due, words], d) => {
    s.push(["INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES (?, ?, 1, 2, ?, '', 0, ?, ?)", [id, USER_ID, name, `2026-01-01T00:00:0${d}.000Z`, `2026-01-01T00:00:0${d}.000Z`]])
    for (let i = 0; i < total; i += 1) {
      const [word, meaning] = words[i % words.length]
      const cid = `00000000-0000-4000-8000-c${String(n).padStart(11, '0')}`
      const box = i < due ? 1 : 0
      s.push(['INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [cid, USER_ID, id, stamp, stamp]])
      s.push(["INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'first', ?, ?, ?)", [cid.replace('-8000-', '-8001-'), USER_ID, cid, i < words.length ? word : `${word}${i}`, stamp, stamp]])
      s.push(["INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'second', ?, ?, ?)", [cid.replace('-8000-', '-8002-'), USER_ID, cid, meaning, stamp, stamp]])
      s.push(['INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at) VALUES (?, ?, (SELECT id FROM srs_boxes WHERE position = ?), ?, ?, 0, ?, ?, ?)', [cid, USER_ID, box, box, box, box === 1 ? '2026-01-01T03:00:00.000Z' : null, stamp, stamp]])
      n += 1
    }
  })
  return s
}

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 384, height: 824 }, deviceScaleFactor: 508 / 384, isMobile: true, hasTouch: true, colorScheme: 'light', reducedMotion: 'reduce', serviceWorkers: 'block' })
const page = await context.newPage()
await page.route(/supabase\.co|powersync\.journeyapps\.com/, (h) => h.abort('internetdisconnected'))
await page.addInitScript(([key, value]) => { try { localStorage.setItem(key, value) } catch {} }, [SESSION_KEY, JSON.stringify(fakeSession(Date.now(), false))])
await page.goto(`${base}/study`, { waitUntil: 'load' })
await page.waitForFunction(() => window.__studybloomE2E !== undefined)
await page.evaluate(async (list) => { for (const [q, v] of list) await window.__studybloomE2E.execute(q, v) }, [...koreanSeed(), ...examSeed({ open: 1 })])
await page.waitForTimeout(2500)
const fonts = await page.evaluate(async () => { await document.fonts.ready; await document.fonts.load('700 40px "Noto Sans KR Variable"', '섭섭하다'); return { vi: document.fonts.check('16px "Be Vietnam Pro"'), kr: document.fonts.check('700 40px "Noto Sans KR Variable"', '섭섭하다') } })
if (!fonts.vi || !fonts.kr) throw new Error(`Font chưa nạp: ${JSON.stringify(fonts)}`)
// Slide "thẻ đến hạn" như ảnh của chủ dự án.
for (let i = 0; i < 6; i += 1) {
  const onDue = await page.evaluate(() => [...document.querySelectorAll('body *')].some((el) => el.childElementCount === 0 && /thẻ đến hạn/.test(el.textContent ?? '') && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().x >= 0 && el.getBoundingClientRect().x < innerWidth))
  if (onDue) break
  const next = page.locator('button[aria-label^="Việc sau"]:not([aria-disabled="true"])')
  if ((await next.count()) === 0) break
  await next.first().evaluate((button) => button.click())
  await page.waitForTimeout(700)
}
// Thông báo lỗi đồng bộ (backend bị cắt khi đo) không thuộc giao diện cần đo.
await page.evaluate(() => {
  for (const el of document.querySelectorAll('body *')) {
    if (el.childElementCount !== 0 || !/^Đồng bộ đang gặp sự cố/.test(el.textContent ?? '')) continue
    let box = el
    while (box && box !== document.body && getComputedStyle(box).position !== 'fixed') box = box.parentElement
    if (box && box !== document.body) box.style.display = 'none'
  }
})
await page.waitForTimeout(800)
await page.screenshot({ path: `${out}/first-screen.png` })
await page.evaluate(() => { for (const el of document.querySelectorAll('[data-chrome="tabs"]')) el.style.setProperty('position', 'static', 'important') })
await page.screenshot({ path: `${out}/full.png`, fullPage: true })

const data = await page.evaluate(() => {
  const rows = []
  const seen = new Set()
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const node = walker.currentNode
    const text = node.textContent.replace(/\s+/g, ' ').trim()
    const el = node.parentElement
    if (!text || !el || seen.has(el)) continue
    const cs = getComputedStyle(el)
    const range = document.createRange()
    range.selectNodeContents(node)
    const r = range.getBoundingClientRect()
    if (r.width < 1 || r.height < 1 || r.x >= innerWidth || r.right <= 0 || el.closest('.sr-only')) continue
    seen.add(el)
    // A vật thể (study card, deck cover, exam paper…) marks its root `data-object`, as verify:screen counts it (scripts/verify-screen-phone.mjs).
    // Until 24.3 this read the class names of the interface before M24 (bg-object, bg-pillar-…), which no element has now.
    const inObject = el.closest('[data-object]') !== null
    rows.push({ text: text.slice(0, 40), size: parseFloat(cs.fontSize), weight: Number(cs.fontWeight), lineHeight: cs.lineHeight, y: Math.round(r.y + scrollY), area: Math.round(r.width * r.height), chrome: el.closest('[data-chrome]')?.getAttribute('data-chrome') ?? '', inObject, input: el.closest('input,textarea,[contenteditable]') !== null })
  }
  return { rows, height: document.documentElement.scrollHeight }
})
const area = data.rows.reduce((sum, row) => sum + row.area, 0)
const share = (filter) => Math.round((100 * data.rows.filter(filter).reduce((sum, row) => sum + row.area, 0)) / area)
const uiSizes = [...new Set(data.rows.filter((row) => !row.inObject && !row.input && row.chrome !== 'tabs' && row.chrome !== 'phone-bar').map((row) => row.size))].sort((a, b) => b - a)
const summary = {
  fonts,
  pageHeight: data.height,
  textPieces: data.rows.length,
  boldAreaPercent: share((row) => row.weight >= 700),
  weight800: data.rows.filter((row) => row.weight >= 800).map((row) => `${row.text} (${row.size}px${row.chrome ? `, ${row.chrome}` : ''})`),
  uiSizes,
  objectWordMax: Math.max(...data.rows.filter((row) => row.inObject).map((row) => row.size)),
}
writeFileSync(`${out}/text.json`, JSON.stringify(data, null, 1))
writeFileSync(`${out}/summary.json`, JSON.stringify(summary, null, 1))
console.log(JSON.stringify(summary, null, 1))
await browser.close()
