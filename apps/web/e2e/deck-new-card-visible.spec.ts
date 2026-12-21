import { expect, test } from '@playwright/test'

import { localSql, openSignedIn, seedCatalogue, chooseDeckCreate, openDeckFromList } from './support.js'

// A long deck on a 360 px phone: the card just added in the editor is brought into view when the deck page comes back.
test.use({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' })

test('the card just added is in view when the editor returns to a long deck', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await page.getByRole('button', { name: 'Tạo bộ thẻ' }).click()
  await page.getByRole('textbox', { name: 'Mặt trước · từ vựng Tên bộ thẻ' }).fill('Long')
  await page.getByRole('combobox', { name: 'Mặt trước · từ vựng Ngôn ngữ' }).click()
  await page.getByRole('option', { name: 'English' }).click()
  await page.getByRole('combobox', { name: 'Mặt sau · nghĩa Ngôn ngữ' }).click()
  await page.getByRole('option', { name: 'Vietnamese' }).click()
  await page.getByRole('button', { name: 'Tạo bộ thẻ' }).click()
  await openDeckFromList(page, 'Long')

  // 40 cards seeded straight into the local database: enough rows that the last one is far below the first screen.
  const deckId = page.url().split('/').pop()
  const rows = Array.from({ length: 40 }, (_, index) => index)
  for (const index of rows) {
    const stamp = `2026-01-01T00:${String(Math.floor(index / 60)).padStart(2, '0')}:${String(index % 60).padStart(2, '0')}.000Z`
    await localSql(page, 'INSERT INTO cards (id, deck_id, created_at, updated_at) VALUES (?, ?, ?, ?)', [`c${index}`, deckId, stamp, stamp])
    await localSql(page, "INSERT INTO card_sides (id, card_id, side, text, created_at, updated_at) VALUES (?, ?, 'first', ?, ?, ?)", [`c${index}-1`, `c${index}`, `word${index}`, stamp, stamp])
    await localSql(page, "INSERT INTO card_sides (id, card_id, side, text, created_at, updated_at) VALUES (?, ?, 'second', ?, ?, ?)", [`c${index}-2`, `c${index}`, `nghia${index}`, stamp, stamp])
  }
  await expect(page.getByRole('list', { name: 'Thẻ trong bộ' }).getByRole('listitem')).toHaveCount(40)
  await expect(page.getByRole('button', { name: /^word39/ })).not.toBeInViewport()
  // Forty cards in the list must not widen the page.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await chooseDeckCreate(page, 'Thêm thẻ')
  const firstSide = page.getByRole('group', { name: 'Mặt trước · English' }).getByRole('textbox', { name: /Nội dung/ })
  await expect(firstSide).toBeFocused()
  await page.keyboard.type('brandnew')
  await page.keyboard.press('Tab')
  await page.keyboard.type('mới tinh')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Quay lại' }).click()

  const added = page.getByRole('button', { name: /^brandnew/ })
  await expect(added).toBeInViewport()
  await expect(page.getByRole('list', { name: 'Thẻ trong bộ' }).getByRole('listitem')).toHaveCount(41)
})
