// SP cases (M24, WBS 24.1t): the concept screen, the real route and what the real side needs (seed, mocked data, a session or none, a step before
// measuring). The components are not listed here: both sides name them with `data-part` and run.mjs pairs them by name (parts.mjs). The concept names
// come from tools/parts.py; the real screen puts the same names on its elements (docs/runbooks/screen-compare.md, "Luật đặt tên data-part").
//   concept     id of screens/<id>.html
//   route       real route, opened on the e2e build (BASE, lib.mjs)
//   teacher     the learner can create classes (capabilities RPC)
//   seed        name in SEEDS of lib.mjs: rows put in the local database after the page opens
//   anon        no session (the auth screens)
//   data        name in DATASETS of lib.mjs: the class RPCs answer it instead of the default sample
//   profileName display name the profile RPC answers (null: no profile row)
//   reopen      the real page is loaded again after the seed (a screen that reads its data once on open)
//   prepare     async (page) => …: a step on the real side before measuring (fill a field, focus one)
import { settle } from '../../../../../../scripts/browser-check.mjs'

/** The auth forms as the concept draws them: filled, one field focused or none. */
async function authPrepare(page, { email = null, password = null, focus = null, confirm = null }) {
  if (email !== null) await page.locator('input[type=email]').fill(email)
  if (password !== null) await page.locator('input[type=password]').first().fill(password)
  if (confirm !== null) await page.locator('input[type=password]').nth(1).fill(confirm)
  if (focus !== null) await page.locator(focus).first().focus()
  else await page.evaluate(() => document.activeElement?.blur()) // fill() focuses the field; the concept's filled field is at rest
  await settle(page)
}

const D001 = '/decks/00000000-0000-4000-8000-00000000d001'

/** A study screen reads its session once on open: open it again on the seeded database, wait for the game, then do `step`. */
async function studyPrepare(page, step = async () => {}) {
  await page.reload({ waitUntil: 'load' })
  await page.locator('[data-part="focusmain"] button, [data-part="focusmain"] input, [data-part="focusmain"] [data-object]').first().waitFor()
  // The first-time Recall hint (a fresh account) covers the game; the concept draws the game without it.
  const hint = page.getByRole('button', { name: 'Đã hiểu' })
  if (await hint.count()) {
    await hint.click()
    await settle(page)
  }
  await step()
  await settle(page)
}

/** Answers a Recall round "Nhớ được" (the first card "Đã quên", as the concept counts a forgotten card) until the end screen. */
async function finishRecallRound(page) {
  for (let index = 0; index < 40; index += 1) {
    if (await page.getByRole('heading', { level: 2 }).count()) return
    const reveal = page.getByRole('button', { name: 'Hiện đáp án' })
    if (await reveal.count()) await reveal.click()
    const next = page.getByRole('button', { name: index === 0 ? 'Đã quên' : 'Nhớ được' })
    if (await next.count()) await next.click()
    await page.waitForTimeout(150)
  }
}

export const CASES = {
  s01: { concept: 'S01', route: '/login', anon: true, prepare: (page) => authPrepare(page, { email: 'maya@example.com', password: 'abcdefghij', focus: 'input[type=email]' }) },
  s02: { concept: 'S02', route: '/register', anon: true, prepare: (page) => authPrepare(page, {}) },
  s03: { concept: 'S03', route: '/forgot-password', anon: true, prepare: (page) => authPrepare(page, { email: 'maya@example.com' }) },
  s04: { concept: 'S04', route: '/reset-password', prepare: (page) => authPrepare(page, { password: 'abcdefghij', focus: 'input[type=password]' }) },
  shell: { concept: 'S05', route: '/study' },
  s05: { concept: 'S05', route: '/study', seed: 's05' },
  s06: { concept: 'S06', route: '/study/today', seed: 'today' },
  // The study session (24.2d): New Learning at Review's first page, and the review game picker, on the decks seed's "Món ăn Hàn Quốc".
  s07: { concept: 'S07', route: '/decks/00000000-0000-4000-8000-00000000d001/learn', seed: 'decks', prepare: async (page) => { await page.reload({ waitUntil: 'load' }); await page.getByRole('button', { name: 'Tiếp' }).waitFor(); await settle(page) } },
  s08: { concept: 'S08', route: '/decks/00000000-0000-4000-8000-00000000d001/review', seed: 'decks', prepare: async (page) => { await page.reload({ waitUntil: 'load' }); await page.getByRole('button', { name: /Bắt đầu với/ }).waitFor(); await settle(page) } },
  // S09 to S14 (24.2d E): the review games of "Món ăn Hàn Quốc" started from the route's `game` (no picker), the end of a Recall round, Auto play.
  s09: { concept: 'S09', route: `${D001}/review?game=recall`, seed: 'decks', prepare: (page) => studyPrepare(page, async () => { await page.getByRole('button', { name: 'Hiện đáp án' }).click() }) },
  s10: { concept: 'S10', route: `${D001}/review?game=guess`, seed: 'decks', prepare: (page) => studyPrepare(page) },
  s11: { concept: 'S11', route: `${D001}/review?game=match`, seed: 'decks', prepare: (page) => studyPrepare(page) },
  s12: { concept: 'S12', route: `${D001}/review?game=fill`, seed: 'decks', prepare: (page) => studyPrepare(page, async () => { await page.getByRole('textbox').fill('냉') }) },
  s13: { concept: 'S13', route: `${D001}/review?game=recall`, seed: 'decks', prepare: (page) => studyPrepare(page, () => finishRecallRound(page)) },
  s14: { concept: 'S14', route: `${D001}/auto-play`, seed: 'decks', prepare: (page) => studyPrepare(page, async () => { const pause = page.getByRole('button', { name: 'Tạm dừng' }); if (await pause.count()) await pause.click() }) },
  s15: { concept: 'S15', route: '/decks', seed: 'decks' },
  s16: { concept: 'S16', route: '/decks/00000000-0000-4000-8000-00000000d001', seed: 'decks' },
  // The concept draws the form filled in: the same name is typed so the preview and the field read alike (24.2c).
  s17: { concept: 'S17', route: '/decks/new', seed: 'decks', prepare: async (page) => { await page.getByRole('textbox', { name: 'Tên bộ thẻ' }).fill('Món ăn đường phố'); await settle(page) } },
  s18: { concept: 'S18', route: '/decks/00000000-0000-4000-8000-00000000d001/cards/new', seed: 'decks', prepare: async (page) => { await page.getByRole('textbox', { name: /^Mặt trước/ }).fill('냉면'); await page.getByRole('textbox', { name: /^Mặt sau/ }).fill('mì lạnh'); await settle(page) } },
  // Bộ thẻ mẫu và xem trước (24.2j): thư viện giả S05_LIBRARY, xem trước S21_PREVIEW (lib.mjs); ngôn ngữ ko/vi từ seed decks.
  s20: { concept: 'S20', route: '/curated', seed: 'decks' },
  // S19: the concept draws step 2 (Ghép cột) of a 3-column file; the real side pastes the same kind of rows and goes to that step (24.2j).
  s19: {
    concept: 'S19',
    route: '/decks/import',
    seed: 'decks',
    prepare: async (page) => {
      await page.getByRole('tab', { name: 'Dán nội dung' }).click()
      await page.getByLabel('Nội dung dán').fill('김치찌개,canh kim chi,món canh\n떡볶이,bánh gạo cay,ăn vặt\n호떡,bánh rán nhân đường,ăn vặt\n순대,dồi Hàn Quốc,ăn vặt\n')
      await page.getByRole('button', { name: 'Tiếp', exact: true }).click()
      await settle(page)
    },
  },
  s21: { concept: 'S21', route: '/curated/00000000-0000-4000-8000-0000000cd000', seed: 'decks' },
  // Tìm thẻ (24.2j): the query of the concept on the decks seed (Món ăn Hàn Quốc holds 김치 cards).
  s22: { concept: 'S22', route: '/search?q=%EA%B9%80%EC%B9%98', seed: 'decks' },
  // The hub as the owner approved it on 2026-12-23: two formats, an attempt with a clock, exams and practice exams.
  s23: { concept: 'S23', route: '/exams', seed: 'examHub' },
  // The exam area (24.2e): the seed of verify-screen's exam-design (a TOPIK II paper format, a reading exam with content and four attempts).
  s24: { concept: 'S24', route: '/exams/formats/00000000-0000-4000-8000-0000000e0001', seed: 'exams' },
  s25: { concept: 'S25', route: '/exams/00000000-0000-4000-8000-0000000e0100', seed: 'exams' },
  s26: { concept: 'S26', route: '/exams/open', seed: 'exams' },
  s27: { concept: 'S27', route: '/exams/attempts/00000000-0000-4000-8000-0000000e0400', seed: 'exams', reopen: true },
  s28: { concept: 'S28', route: '/exams/attempts/00000000-0000-4000-8000-0000000e0402/result', seed: 'exams' },
  s29: { concept: 'S29', route: '/exams/attempts/00000000-0000-4000-8000-0000000e0402/review', seed: 'exams' },
  s30: { concept: 'S30', route: '/exams/history', seed: 'exams' },
  s31: { concept: 'S31', route: '/stories', seed: 'stories' },
  s32: { concept: 'S32', route: '/stories/00000000-0000-4000-8000-000000000501', seed: 'stories' },
  // The reader as S33 draws it: paragraph 2's comments open (a column on a computer, a sheet on a phone) and the word 창밖 open.
  s33: {
    concept: 'S33',
    route: '/stories/00000000-0000-4000-8000-000000000501/chapters/00000000-0000-4000-8000-000000000501:3',
    seed: 'stories',
    prepare: async (page) => {
      await page.getByRole('button', { name: 'Bản dịch', exact: true }).click()
      if ((page.viewportSize()?.width ?? 0) > 600) await page.getByRole('button', { name: '7 bình luận' }).click()
      await settle(page)
      await page.getByRole('button', { name: '창밖' }).click()
      await settle(page)
    },
  },
  s34: { concept: 'S34', route: '/classes' },
  s35: { concept: 'S35', route: '/classes/c1', data: 's35' },
  s36: { concept: 'S36', route: '/join/tok-1', profileName: null, prepare: async (page) => { await page.getByLabel(/Tên hiển thị trong lớp/).fill('Maya'); await settle(page) } },
  // The teacher's classes (24.2h): the class RPC fixture of verify-screen (lib.mjs falls back to it).
  s46: { concept: 'S46', route: '/teach/classes', teacher: true },
  s47: { concept: 'S47', route: '/teach/classes/00000000-0000-4000-8000-0000000c2001', teacher: true },
  s48: { concept: 'S48', route: '/teach/classes/00000000-0000-4000-8000-0000000c2001/assignments/00000000-0000-4000-8000-0000000a3001', teacher: true },
  s37: { concept: 'S37', route: '/stats', seed: 'progress' },
  s38: { concept: 'S38', route: '/stats/streak', seed: 'progress' },
  s39: { concept: 'S39', route: '/menu', teacher: true },
}
