// Fixture of the learner's home for the visual checks (scripts/verify-home.mjs, scripts/verify-home-grid.mjs): dev and e2e builds only, never part of the app.
import { fakeSession, librarySeed } from './verify-screen.mjs'

export const USER_ID = '00000000-0000-4000-8000-000000000001'
export const SESSION_KEY = 'sb-zrzibcjffwozemjlmdcp-auth-token'
export const HEIGHTS = { 1920: 1080, 1440: 1024, 1280: 800, 430: 932, 390: 844, 360: 800 }

/** Rows on top of the library seed: study minutes per day, cards studied today, a Japanese deck whose due cards carry readings. */
export function homeFixture() {
  const stamp = '2026-01-01T00:00:00.000Z'
  const statements = [
    ["INSERT INTO languages (id, code, name, text_direction) VALUES ('3', 'ja', 'Japanese', 'ltr')", []],
    ["INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES ('00000000-0000-4000-8000-00000000d005', ?, 3, 1, 'Japanese N3 – Everyday', '', 0, ?, ?)", [USER_ID, '2026-01-01T00:00:09.000Z', '2026-01-01T00:00:09.000Z']],
  ]
  const ja = [['挑戦', 'ちょうせん [chōsen]', 'challenge', '2025-12-01T03:00:00.000Z'], ['成長', 'せいちょう [seichō]', 'growth', '2025-12-02T03:00:00.000Z'], ['学ぶ', 'まなぶ [manabu]', 'to learn', '2025-12-03T03:00:00.000Z']]
  ja.forEach(([word, reading, meaning, answered], index) => {
    const id = `00000000-0000-4000-8000-0000000c1${String(index).padStart(3, '0')}`
    statements.push(['INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [id, USER_ID, '00000000-0000-4000-8000-00000000d005', stamp, stamp]])
    statements.push(["INSERT INTO card_sides (id, owner_id, card_id, side, text, transcription, created_at, updated_at) VALUES (?, ?, ?, 'first', ?, ?, ?, ?)", [id.replace('0000000c', '0000001b'), USER_ID, id, word, reading, stamp, stamp]])
    statements.push(["INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'second', ?, ?, ?)", [id.replace('0000000c', '0000002c'), USER_ID, id, meaning, stamp, stamp]])
    statements.push(['INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at) VALUES (?, ?, (SELECT id FROM srs_boxes WHERE position = 1), 1, 1, 0, ?, ?, ?)', [id, USER_ID, answered, stamp, stamp]])
  })
  // Study minutes (learning + repeating) for the last 84 days, shaped like a week with a peak, so every period of the chart has bars.
  const now = new Date()
  const shape = [20, 28, 40, 58, 24, 12, 18]
  for (let ago = 0; ago < 84; ago += 1) {
    if (ago > 12 && ago % 5 === 0) continue
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago)
    const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
    const minutes = ago < 12 ? shape[ago % 7] + (ago > 6 ? 0 : 6) : 8 + ((ago * 7) % 25)
    const id = `00000000-0000-4000-8000-0000000f${String(ago).padStart(4, '0')}`
    statements.push(['INSERT INTO study_days (id, owner_id, device_id, day, total_ms) VALUES (?, ?, ?, ?, ?)', [id, USER_ID, 'fixture', day, minutes * 60_000]])
    statements.push(['INSERT INTO study_day_pair_stats (id, owner_id, study_day_id, lower_language_id, higher_language_id, right_count, wrong_count, right_repeat_count, wrong_repeat_count, learning_ms, repeating_ms) VALUES (?, ?, ?, 1, 2, 5, 1, 0, 0, ?, ?)', [id.replace('0000000f', '0000001f'), USER_ID, id, Math.round(minutes * 0.4 * 60_000), Math.round(minutes * 0.6 * 60_000)]])
    if (ago === 0) {
      ;['00000000-0000-4000-8000-0000000c0000', '00000000-0000-4000-8000-0000000c0001', '00000000-0000-4000-8000-0000000c0006', '00000000-0000-4000-8000-0000000c0007', '00000000-0000-4000-8000-0000000c0005'].forEach((cardId, index) => {
        statements.push(["INSERT INTO study_day_cards (id, owner_id, pair_stat_id, card_id, status) VALUES (?, ?, ?, ?, 'repeated')", [`00000000-0000-4000-8000-0000000d${String(index).padStart(4, '0')}`, USER_ID, id.replace('0000000f', '0000001f'), cardId]])
      })
    }
  }
  return statements
}

const iso = (offsetDays) => new Date(Date.now() + offsetDays * 86_400_000).toISOString()


/** Opens /study signed in with the fixture. `state` is `full` (decks, study time, assignment, class) or `new` (nothing). */
export async function openHome(browser, { base, width, mode, state, height }) {
  const context = await browser.newContext({ viewport: { width, height: height ?? HEIGHTS[width] ?? 900 }, colorScheme: mode, reducedMotion: 'reduce', serviceWorkers: 'block' })
  const page = await context.newPage()
  await page.route(/supabase\.co|powersync\.journeyapps\.com/, (route) => route.abort('internetdisconnected'))
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_accounts_list_my_permissions/, (route) => route.fulfill({ json: [] }))
  await page.route(/rpc\/fc_accounts_get_my_profile/, (route) => route.fulfill({ json: { display_name: 'Maya', native_language_id: 2, learning_goal: 'study' } }))
  if (state === 'full') {
    await page.route(/rpc\/fc_classes_list_my_classes/, (route) => route.fulfill({ json: [{ id: 'c1', name: 'Conversation practice', teacher_name: 'Keiko Tanaka', joined_at: iso(-30), archived_at: null, show_student_list: false }] }))
    await page.route(/rpc\/fc_classes_list_my_assignments/, (route) =>
      route.fulfill({ json: [{ id: 'a1', class_id: 'c1', version_id: 'v1', exam_id: 'e1', exam_title: 'Conversation practice', title: 'Conversation practice', version: 1, version_unpublished_at: null, mode: 'practice', scope: 'class', opens_at: null, due_at: iso(4), max_attempts: 3, grading_policy: 'highest', grading_policy_changed_at: null, created_by: 't1', status: 'open', class_name: 'Japanese · Intermediate (N3)', counted_attempts: 0, attempts_left: 3, score: null }] }),
    )
  }
  await page.addInitScript(([key, value]) => { try { localStorage.setItem(key, value) } catch { /* no storage */ } }, [SESSION_KEY, JSON.stringify(fakeSession())])
  await page.goto(`${base}/study`, { waitUntil: 'load' })
  if (state === 'full') {
    await page.waitForFunction(() => window.__studybloomE2E !== undefined)
    await page.evaluate(async (list) => { for (const [statement, values] of list) await window.__studybloomE2E.execute(statement, values) }, [...librarySeed(), ...homeFixture()])
  }
  await page.waitForTimeout(3500)
  return { context, page }
}
