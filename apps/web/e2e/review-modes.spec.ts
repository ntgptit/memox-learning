import { expect, test } from '@playwright/test'

import { deckMoreMode, openMoreModes, createDeckWithCards, localRows, localSql, openSignedIn, seedCatalogue } from './support.js'

// WBS 5.5: the other review-like modes, opened from the deck page.
test('Check asks the learned cards, then a new round asks them again', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Nature', [['harvest', 'mùa gặt']])
  // The card is learned (Box 100).
  await localSql(page, 'UPDATE card_progress SET box_id = (SELECT id FROM srs_boxes WHERE position = 100)')

  await openMoreModes(page)
  await expect(deckMoreMode(page, 'Ôn sớm')).toBeDisabled()
  await deckMoreMode(page, 'Kiểm tra · 1').click()
  await expect(page).toHaveURL(/\/review\?mode=check$/)
  await page.getByRole('button', { name: /^Nhớ lại/ }).click()
  await expect(page.getByText('mùa gặt', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Hiện đáp án' }).click()
  await page.getByRole('button', { name: 'Nhớ được' }).click()
  await expect(page.getByRole('heading', { name: 'Đã ôn xong' })).toBeVisible()
  await expect
    .poll(() => localRows(page, "SELECT b.position, (SELECT count(*) FROM card_check_marks WHERE source = 'check') AS marks FROM card_progress p JOIN srs_boxes b ON b.id = p.box_id"))
    .toEqual([{ position: 100, marks: 1 }])

  await page.getByRole('button', { name: 'Bắt đầu vòng mới' }).click()
  await page.getByRole('button', { name: /^Nhớ lại/ }).click()
  await expect(page.getByText('mùa gặt', { exact: true })).toBeVisible()
})

test('Single game asks a new card and Simple learns it at once', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await localSql(
    page,
    "INSERT INTO user_preferences (id, owner_id, key, value, created_at, updated_at) VALUES ('pref-1', '00000000-0000-4000-8000-000000000001', 'game.single.selection_mode', '\"simple\"', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')",
  )
  await createDeckWithCards(page, 'Nature', [['meadow', 'đồng cỏ']])

  await openMoreModes(page)
  await deckMoreMode(page, 'Một game').click()
  await expect(page).toHaveURL(/\/review\?mode=single_game$/)
  await page.getByRole('button', { name: /^Nhớ lại/ }).click()
  await page.getByRole('button', { name: 'Hiện đáp án' }).click()
  await page.getByRole('button', { name: 'Nhớ được' }).click()
  await expect(page.getByRole('heading', { name: 'Đã ôn xong' })).toBeVisible()
  await expect.poll(() => localRows(page, 'SELECT b.position FROM card_progress p JOIN srs_boxes b ON b.id = p.box_id')).toEqual([{ position: 100 }])
  await expect.poll(() => localRows(page, 'SELECT right_count FROM study_day_pair_stats')).toEqual([{ right_count: 1 }])
})

// A search param no route accepts is dropped from the address (router `search.strict`), so a typed or stale link
// never reaches a screen as raw text: here an unknown mode used to show "review.mode.game" and open a session with it.
test('an unknown review mode in the address falls back to plain Review and leaves the address', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Nature', [['harvest', 'mùa gặt']])
  const deckPath = new URL(page.url()).pathname
  await page.goto(`${deckPath}/review?mode=game`)
  await expect(page).toHaveURL(new RegExp(`${deckPath}/review$`))
  await expect(page.getByText(/review\.mode\./)).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Không có thẻ cần ôn' })).toBeVisible()
})
