import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { BACKEND, settle } from '../../../../../../scripts/browser-check.mjs'
import { classAnswer } from '../../../../../../scripts/class-rpc-fixture.mjs'
import { examDesignSeed } from '../../../../../../scripts/exam-design-seed.mjs'
import { storiesRpcAnswer } from '../../../../../../scripts/stories-seed.mjs'
import { S05_LIBRARY, S21_PREVIEW, decksSeed, examHubSeed, progressSeed, s05Seed, storiesSeed, todaySeed } from './seeds.mjs'
export const REPO = fileURLToPath(new URL('../../../../../../', import.meta.url))
const require = createRequire(`${REPO}apps/web/package.json`)
export const { chromium } = require('playwright')

export const CONCEPT_DIR = `${REPO}docs/process/ui-exemplars/client/screens`
export const BASE = process.env.SP_BASE ?? 'http://127.0.0.1:4173'
export const DSF = 2
const USER_ID = '00000000-0000-4000-8000-000000000001'
const SESSION_KEY = 'sb-zrzibcjffwozemjlmdcp-auth-token'

export const contextFor = (browser, width, mode) => browser.newContext({
  viewport: { width, height: width <= 600 ? 800 : 900 },
  deviceScaleFactor: DSF, colorScheme: mode, reducedMotion: 'reduce',
  isMobile: width <= 600, hasTouch: width <= 600,
  timezoneId: 'Asia/Ho_Chi_Minh', locale: 'vi-VN',
})

// Điện thoại (<= 600 px) phải đo với con trỏ cảm ứng: app đổi mật độ và chữ khi `(pointer: coarse)`.
// Không bật cảm ứng thì số đo 360 sai mà vẫn trông hợp lý (cỡ h1 24/800 thay vì 26/600), nên dừng ngay thay vì đo tiếp.
export async function assertPointer(page, width) {
  const coarse = await page.evaluate(() => matchMedia('(pointer: coarse)').matches)
  if (coarse !== (width <= 600)) throw new Error(`Con trỏ sai ở ${width} px: (pointer: coarse) = ${coarse}, cần ${width <= 600}. Bật isMobile và hasTouch trong contextFor: không đo`)
  return coarse
}

export async function ready(page) {
  await page.evaluate(() => document.fonts.ready)
  // A screen with no 400-weight text (a game: labels and buttons are 600) never makes the browser load that face; load it, then check (24.2d).
  await page.evaluate(() => document.fonts.load('16px "Be Vietnam Pro"').catch(() => []))
  const ok = await page.evaluate(() => document.fonts.check('16px "Be Vietnam Pro"'))
  if (!ok) throw new Error('Font chưa nạp: không so')
}

function encode(o) { return Buffer.from(JSON.stringify(o)).toString('base64url') }
function fakeSession(now = Date.now()) {
  const expiresAt = Math.floor(now / 1000) + 3600
  const token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: USER_ID, exp: expiresAt, role: 'authenticated' })}.signature`
  return { access_token: token, refresh_token: 'refresh', token_type: 'bearer', expires_in: 3600, expires_at: expiresAt, user: { id: USER_ID, email: 'maya@example.com', aud: 'authenticated', app_metadata: {}, user_metadata: {} } }
}

// Data of S34 (concept sample): two classes, three assignments.
const LEARNING = [
  { id: 'c1', name: 'Lớp Sơ cấp 2A', teacher_name: 'Cô Lan', joined_at: '2026-11-12T00:00:00Z', archived_at: null },
  { id: 'c2', name: 'Luyện thi TOPIK II tối thứ Ba', teacher_name: 'Thầy Minh', joined_at: '2026-11-13T00:00:00Z', archived_at: null },
]
const base = { version_id: 'v1', grading_policy: 'first', counted_attempts: 0, score: null }
const MINE = [
  { ...base, id: 'a1', class_id: 'c1', class_name: 'Lớp Sơ cấp 2A', exam_id: 'e1', exam_title: 'Đề luyện tập 05, phần Đọc', mode: 'practice', opens_at: null, due_at: '2026-12-09T14:00:00Z', max_attempts: 2, status: 'open', attempts_left: 2 },
  { ...base, id: 'a2', class_id: 'c2', class_name: 'Luyện thi TOPIK II tối thứ Ba', exam_id: 'e2', exam_title: 'Thi thử TOPIK II kỳ 96', mode: 'mock', opens_at: null, due_at: '2026-12-11T14:00:00Z', max_attempts: 1, status: 'open', attempts_left: 1 },
  { ...base, id: 'a3', class_id: 'c1', class_name: 'Lớp Sơ cấp 2A', exam_id: 'e3', exam_title: 'Đề luyện tập 06, phần Nghe', mode: 'practice', opens_at: '2026-12-14T01:00:00Z', due_at: '2026-12-16T14:00:00Z', max_attempts: 2, status: 'scheduled', attempts_left: 2 },
]

// `exams`: the exam design seed of verify-screen (24.2e), its clock at the pinned time of the cases.
const SEEDS = { s05: s05Seed, decks: decksSeed, progress: progressSeed, today: todaySeed, exams: () => examDesignSeed(USER_ID, Date.parse('2026-12-09T02:00:00Z')), stories: storiesSeed, examHub: examHubSeed }

// Data of S35 (WP 23.15, concept sample): the class "Lớp Sơ cấp 2A" joined on 02/11 whose teacher shows the class list (18 learners, the learner is one of them),
// and its four assignments: to do, attempts so far, done, not open yet. A mock with attempts counts as done (domain/my-assignment), so the concept's "2 lượt" row is a practice.
const S35_LEARNING = [{ ...LEARNING[0], joined_at: '2026-11-01T17:00:00Z', show_student_list: true }, LEARNING[1]]
const S35_MINE = [
  MINE[0],
  { ...base, id: 'a4', class_id: 'c1', class_name: 'Lớp Sơ cấp 2A', exam_id: 'e4', exam_title: 'Thi thử Đọc, tuần 2', mode: 'practice', opens_at: null, due_at: '2026-12-05T14:00:00Z', max_attempts: 3, status: 'open', counted_attempts: 2, attempts_left: 1 },
  { ...base, id: 'a5', class_id: 'c1', class_name: 'Lớp Sơ cấp 2A', exam_id: 'e5', exam_title: 'Đề luyện tập 04, phần Nghe', mode: 'practice', opens_at: null, due_at: '2026-12-03T14:00:00Z', max_attempts: 1, status: 'open', counted_attempts: 1, attempts_left: 0, score: { attempt_id: 'x', total_score: 29, max_score: 30, level: null, skill: 'listening' } },
  MINE[2],
]
const MATES = ['Hà', 'Tuấn', 'Nam', 'Quân', 'Linh', 'Phúc', 'Khoa', 'Mai', 'Bình', 'Dũng', 'An', 'Vy', 'Trang', 'Sơn', 'Maya', 'Lộc', 'Hải', 'Yến'].map((display_name) => ({ user_id: display_name === 'Maya' ? USER_ID : `m-${display_name}`, display_name }))
const DATASETS = { s35: { learning: S35_LEARNING, mine: S35_MINE, roster: MATES } }

export async function openReal(page, route, { teacher = true, seed = null, anon = false, data = null, profileName = 'Maya', reopen = false } = {}) {
  const sets = data === null ? { learning: LEARNING, mine: MINE, roster: [] } : DATASETS[data]
  await page.route(BACKEND, (h) => h.abort('internetdisconnected'))
  // `route` does not see WebSockets: the sync socket is closed at once (scripts/browser-check.mjs).
  await page.routeWebSocket(BACKEND, (socket) => socket.close({ code: 1000, reason: 'backend cut by the SP suite' }))
  await page.route(/supabase\.co\/rest\/v1\/rpc\/(\w+)/, (h) => {
    const name = /rpc\/(\w+)/.exec(h.request().url())?.[1] ?? ''
    if (name === 'fc_accounts_list_my_roles') return h.fulfill({ json: [] })
    // The comment counts and paragraph 2's thread of the stories seed (S33).
    if (storiesRpcAnswer(name) !== undefined) return h.fulfill({ json: storiesRpcAnswer(name) })
    // A learner with no display name: the server has no profile row to give (null), as the app's profile schema expects.
    if (name === 'fc_accounts_get_my_profile') return h.fulfill({ json: profileName === null ? null : { display_name: profileName, native_language_id: null, learning_goal: null } })
    if (name === 'fc_classes_list_my_classes') return h.fulfill({ json: sets.learning })
    if (name === 'fc_classes_list_my_assignments') return h.fulfill({ json: sets.mine })
    if (name === 'fc_classes_list_class_roster') return h.fulfill({ json: sets.roster })
    if (name === 'fc_content_list_curated_decks') return h.fulfill({ json: S05_LIBRARY })
    if (name === 'fc_content_get_curated_deck_preview') return h.fulfill({ json: S21_PREVIEW })
    if (name === 'fc_accounts_get_my_capabilities') return h.fulfill({ json: teacher ? [{ scope_kind: 'personal', scope_id: null, capability: 'class.create' }] : [] })
    // The teacher's class screens (S46–S48, 24.2h) read the class fixture of verify-screen (scripts/class-rpc-fixture.mjs).
    const fake = classAnswer(name, h.request().postDataJSON() ?? {})
    if (fake !== undefined) return h.fulfill({ json: fake })
    return h.fallback()
  })
  await page.clock.setFixedTime(new Date('2026-12-09T09:00:00+07:00'))
  if (!anon) await page.addInitScript(([k, v]) => { try { localStorage.setItem(k, v) } catch {} }, [SESSION_KEY, JSON.stringify(fakeSession())])
  await page.goto(BASE + route, { waitUntil: 'load' })
  if (seed !== null) {
    await page.waitForFunction(() => window.__studybloomE2E !== undefined)
    // One write transaction (the hook's executeAll), as a sync checkpoint lands.
    await page.evaluate(async (list) => window.__studybloomE2E.executeAll(list), SEEDS[seed]())
    // A screen that reads its data once on open (the exam attempt) saw an empty database: open it again on the seeded one (24.2e).
    if (reopen) {
      await page.reload({ waitUntil: 'load' })
      await page.waitForFunction(() => window.__studybloomE2E !== undefined)
    }
    // Bring the lazily read blocks (Bộ thẻ mẫu) in, then back to the top. Every wait is a condition (settle), never a fixed pause.
    await settle(page)
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await settle(page)
    await page.evaluate(() => window.scrollTo(0, 0))
  }
  await settle(page)
  await ready(page)
}

export async function openConcept(page, id, mode) {
  await page.clock.setFixedTime(new Date('2026-12-09T09:00:00+07:00'))
  await page.goto(`file://${CONCEPT_DIR}/${id}${mode === 'dark' ? '-dark' : ''}.html`, { waitUntil: 'load' })
  await settle(page)
  await ready(page)
}
