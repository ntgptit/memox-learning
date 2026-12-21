import { expect, test, type Page } from '@playwright/test'

import { localSql, openSignedIn, seedCatalogue, USER_ID, chooseDeckRowMenuItem, deckRow, openDeckFromList } from './support.js'

/**
 * A five-level tree on the screens, the shared tree of the hierarchy regression tests:
 *
 *   A ├ B ├ C └ D └ E (2 cards)
 *     │   └ F (hidden) └ G (2 cards)
 *     └ H (2 cards)
 *   X (apart)
 */
const STAMP = '2026-01-01T00:00:00.000Z'
const TREE: [id: string, parent: string | null, hidden: boolean][] = [
  ['A', null, false],
  ['B', 'A', false],
  ['C', 'B', false],
  ['D', 'C', false],
  ['E', 'D', false],
  ['F', 'B', true],
  ['G', 'F', false],
  ['H', 'A', false],
  ['X', null, false],
]

async function seedTree(page: Page) {
  for (const [id, parent, hidden] of TREE) {
    await localSql(
      page,
      "INSERT INTO decks (id, owner_id, parent_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES (?, ?, ?, 1, 2, ?, '', ?, ?, ?)",
      [`deck-${id}`, USER_ID, parent === null ? null : `deck-${parent}`, id, hidden ? 1 : 0, STAMP, STAMP],
    )
  }
  for (const leaf of ['E', 'G', 'H']) {
    for (const index of [0, 1]) {
      const card = `card-${leaf}${index}`
      await localSql(page, 'INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)', [card, USER_ID, `deck-${leaf}`, STAMP, STAMP])
      // Every card has its progress row in the new box from the moment it is created.
      await localSql(page, 'INSERT INTO card_progress (id, owner_id, box_id, is_excluded, last_answered_at, created_at, updated_at) VALUES (?, ?, (SELECT id FROM srs_boxes WHERE position = 0), 0, ?, ?, ?)', [card, USER_ID, STAMP, STAMP, STAMP])
      await localSql(page, "INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'first', ?, ?, ?)", [`${card}-1`, USER_ID, card, `${leaf}${index}`, STAMP, STAMP])
      await localSql(page, "INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) VALUES (?, ?, ?, 'second', ?, ?, ?)", [`${card}-2`, USER_ID, card, `${leaf}${index} nghĩa`, STAMP, STAMP])
    }
  }
}

// A deck of sub-decks is the deck list's screen (DeckLevel): its sub-decks and their controls fill the page.
const subDecks = (page: Page) => page.getByRole('main')
// The study summary's one button of a deck of sub-decks ("Bắt đầu học", named with the count of new cards).
const learnNew = (page: Page, count: number) => page.getByRole('region', { name: 'Việc cần làm của bộ' }).getByRole('button', { name: `Bắt đầu học · ${count}`, exact: true })

test('drilling down five levels, a hidden branch stays out of the totals and out of Learn until shown again', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await seedTree(page)

  // Only the roots are listed; A counts E and H (the hidden branch is not in its total).
  // Sub-decks are not listed here: a deck of sub-decks opens its own page.
  await expect(deckRow(page, 'A')).toBeVisible()
  await expect(deckRow(page, 'X')).toBeVisible()
  for (const hidden of ['B', 'C', 'F', 'G', 'H']) await expect(deckRow(page, hidden)).toHaveCount(0)

  await openDeckFromList(page, 'A')
  await expect(page.getByRole('heading', { level: 1, name: 'A' })).toBeVisible()
  await expect(page.getByText(/ · 4 thẻ$/).first()).toBeVisible()
  // Learn takes what the totals count, not the hidden branch: the new cards of E and H.
  // A deck of sub-decks has the deck list's summary: nothing due, so its one button learns.
  const summary = page.getByRole('region', { name: 'Việc cần làm của bộ' })
  await expect(summary.getByRole('heading', { name: '4 thẻ mới' })).toBeVisible()
  await expect(learnNew(page, 4)).toBeEnabled()
  await expect(subDecks(page).getByRole('button', { name: 'F', exact: true })).toHaveCount(0)

  // Down to the leaf, then back up through the breadcrumb.
  await subDecks(page).getByRole('button', { name: 'B', exact: true }).click()
  await subDecks(page).getByRole('button', { name: 'C', exact: true }).click()
  await subDecks(page).getByRole('button', { name: 'D', exact: true }).click()
  await subDecks(page).getByRole('button', { name: 'E', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'E' })).toBeVisible()
  const path = page.getByRole('navigation', { name: 'Đường dẫn bộ thẻ' })
  for (const name of ['A', 'B', 'C', 'D']) await expect(path.getByRole('button', { name, exact: true })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Thẻ trong bộ' }).getByRole('listitem')).toHaveCount(2)
  await path.getByRole('button', { name: 'B', exact: true }).click()

  // The hidden F shows on request, with its own cards, and showing it again moves it into B's total.
  await expect(page.getByRole('heading', { level: 1, name: 'B' })).toBeVisible()
  await page.getByRole('button', { name: 'Tuỳ chọn danh sách' }).click()
  await page.getByRole('menuitemcheckbox', { name: 'Hiện 1 bộ đã ẩn' }).click()
  await expect(subDecks(page).getByRole('button', { name: 'F', exact: true })).toBeVisible()
  // F holds a sub-deck, so it is managed from its card's menu here, one level up.
  await chooseDeckRowMenuItem(page, 'F', 'Hiện lại bộ thẻ')
  await expect(subDecks(page).getByRole('button', { name: 'F', exact: true })).toBeVisible()
  await expect(page.getByText(/ · 4 thẻ$/).first()).toBeVisible() // E and G now

  // F is shown again, so its cards are Learn's: from the top deck, E, G and H.
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'A' })).toBeVisible()
  await learnNew(page, 6).click()
  await expect(page).toHaveURL(/\/decks\/deck-A\/learn$/)
})
