import { expect, test, type Page } from '@playwright/test'

import {
  createDeckWithCards,
  deckCard,
  deckMenuItem,
  deckRow,
  describeEachColorScheme,
  expectNoViolations,
  localRows,
  localSql,
  nextReviewCard,
  openDeckActions,
  openModesSubmenu,
  openSignedIn,
  seedCatalogue,
  USER_ID,
} from './support.js'

// The redesigned deck list, version D (docs/ui-redesign/specs/scr-c-deck-list.md, explorations/deck-list/DECISION.md):
// "Today" starts the pair's next step in one tap; each deck is a card (cover word, progress, one quick study action, "⋯"
// for the rest); a tap opens the deck, a long press starts selecting; chips filter by state. Criteria AC1..AC6.

const library = (page: Page) => page.getByRole('list', { name: 'Bộ thẻ' })
const filters = (page: Page) => page.getByRole('group', { name: 'Lọc bộ thẻ' })
const back = (page: Page) => page.getByRole('button', { name: 'Quay lại' }).click()

async function twoDecks(page: Page) {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Nature', [['harvest', 'mùa gặt']])
  await back(page)
  await createDeckWithCards(page, 'Travel', [['plane', 'máy bay'], ['train', 'tàu']])
  await back(page)
  await expect(library(page)).toBeVisible()
  // The "deck created" toasts sit where the selection bar appears; let them go first.
  await expect(page.getByRole('region', { name: 'Thông báo' }).getByRole('dialog', { includeHidden: true })).toHaveCount(0, { timeout: 15_000 })
}

async function startSelecting(page: Page) {
  await page.getByRole('button', { name: 'Tuỳ chọn danh sách' }).click()
  await page.getByRole('menuitem', { name: 'Chọn nhiều bộ thẻ' }).click()
}

test('Today starts new learning of the pair in one tap, above the library, and offers to resume it (AC1)', async ({ page }) => {
  test.slow()
  await twoDecks(page)
  const today = page.getByRole('region', { name: 'Hôm nay' })
  await expect(today.getByRole('heading', { name: '3 thẻ mới' })).toBeVisible()
  const learn = today.getByRole('button', { name: 'Bắt đầu học · 3 — EN → VI' })
  // The study action comes before the library and is inside the first screen.
  const [button, rows, viewport] = [await learn.boundingBox(), await library(page).boundingBox(), page.viewportSize()]
  expect(button!.y + button!.height).toBeLessThanOrEqual(rows!.y)
  expect(button!.y + button!.height).toBeLessThanOrEqual(viewport!.height)

  await learn.click()
  await expect(page).toHaveURL(/\/decks\/learn\?first=\d+&second=\d+$/)
  await expect(page.getByText('harvest', { exact: true })).toBeVisible()
  await nextReviewCard(page)
  await page.getByRole('button', { name: 'Thoát phiên học' }).click()
  await expect(page).toHaveURL(/\/decks$/)

  // The root's unfinished session: the pair says so and its step becomes Resume (no card is due yet).
  await expect(today.getByRole('heading', { name: 'Phiên học đang dở' })).toBeVisible()
  await today.getByRole('button', { name: 'Tiếp tục học — EN → VI' }).click()
  await expect(page).toHaveURL(/\/decks\/learn\?first=\d+&second=\d+$/)
  expect(await localRows(page, "SELECT COUNT(*) AS sessions FROM study_sessions WHERE status = 'active'")).toEqual([{ sessions: 1 }])
})

test("a deck card studies in one tap, opens on a tap, and keeps the other modes behind its \"⋯\" (AC3)", async ({ page }) => {
  await twoDecks(page)
  const travel = deckCard(page, 'Travel')
  await expect(travel).toContainText('2 thẻ')
  await expect(travel.getByRole('img', { name: 'Đã thuộc 0, sắp thuộc 0, đang học 0, mới 2' })).toBeVisible()

  // "⋯": the card's own step is not repeated; a mode with nothing to ask is listed but unavailable.
  await openDeckActions(page, 'Travel')
  await openModesSubmenu(page)
  await expect(deckMenuItem(page, 'Ôn sớm')).toBeDisabled()
  await expect(deckMenuItem(page, 'Học mới · 2')).toHaveCount(0)
  // The open submenu holds the menu behind it: close the menu and open it again for "Thêm thẻ".
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(page.getByRole('dialog', { name: 'Travel' })).toHaveCount(0)
  await openDeckActions(page, 'Travel')
  await deckMenuItem(page, 'Thêm thẻ').click()
  await expect(page).toHaveURL(/\/decks\/[^/]+\/cards\/new$/)
  await back(page)
  await page.goto('/decks')

  // A tap on the card opens the deck.
  await deckRow(page, 'Travel').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Travel' })).toBeVisible()
  await back(page)

  // The quick action starts the deck's step without opening it.
  await travel.getByRole('button', { name: 'Học mới · 2 — Travel' }).click()
  await expect(page).toHaveURL(/\/decks\/[^/]+\/learn$/)
  await expect(page.getByRole('button', { name: 'Thoát phiên học' })).toBeVisible()
})

test('160 decks and a long unspaced name stay inside a 360 px screen (AC5)', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'pins a phone viewport')
  await page.setViewportSize({ width: 360, height: 780 })
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  // 110 decks due, 40 new, 10 learned, one with a long unspaced name.
  const series = 'WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 160)'
  const stamp = "'2026-01-01T00:00:00.000Z'"
  await localSql(page, `${series} INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) SELECT printf('d%03d', i), ?, 1, 2, CASE WHEN i = 1 THEN 'korean_flashcards_TOPIK_II_100_korean_flashcards_TOPIK_II_100_xx' ELSE 'Deck ' || i END, '', 0, ${stamp}, ${stamp} FROM n`, [USER_ID])
  await localSql(page, `${series} INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) SELECT printf('c%03d', i), ?, printf('d%03d', i), ${stamp}, ${stamp} FROM n`, [USER_ID])
  for (const side of ['first', 'second']) {
    await localSql(page, `${series} INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) SELECT printf('s%03d', i) || ?, ?, printf('c%03d', i), ?, 'word' || i, ${stamp}, ${stamp} FROM n`, [side, USER_ID, side])
  }
  await localSql(
    page,
    `${series} INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at) SELECT printf('c%03d', i), ?, (SELECT id FROM srs_boxes WHERE position = CASE WHEN i <= 110 THEN 1 WHEN i <= 150 THEN 0 ELSE 100 END), 1, 1, 0, CASE WHEN i <= 110 THEN '2020-01-01T00:00:00.000Z' ELSE NULL END, ${stamp}, ${stamp} FROM n`,
    [USER_ID],
  )
  await page.reload()
  await expect(filters(page).getByRole('button')).toHaveText(['Tất cả', '110 bộ cần ôn', 'Mới 40', 'Đã thuộc 10'])
  const outside = await page.evaluate(() => [...document.querySelectorAll('main *')].filter((element) => element.getBoundingClientRect().right > window.innerWidth + 0.5).length)
  expect(outside).toBe(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

describeEachColorScheme(() => {
  test("the deck list, a deck's actions and the selection have no axe violations (AC6)", async ({ page }) => {
    await twoDecks(page)
    await expectNoViolations(page, 'deck list')
    await openDeckActions(page, 'Travel')
    await expectNoViolations(page, 'deck actions')
    await page.keyboard.press('Escape')
    await startSelecting(page)
    await expectNoViolations(page, 'selecting decks')
  })
})
