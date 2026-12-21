import { expect, test } from '@playwright/test'

import { openSignedIn, seedCatalogue, chooseDeckListAction, deckRow } from './support.js'

// Creating decks of one language pair on a 360 px phone: the pair first, remembered from the newest root deck, swappable.
test.use({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' })

test('a new deck starts from the previous pair, and the two languages can be swapped', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)

  await page.getByRole('button', { name: 'Tạo bộ thẻ' }).click()
  await page.getByRole('combobox', { name: 'Mặt trước · từ vựng Ngôn ngữ' }).click()
  await page.getByRole('option', { name: 'English' }).click()
  await page.getByRole('combobox', { name: 'Mặt sau · nghĩa Ngôn ngữ' }).click()
  await page.getByRole('option', { name: 'Vietnamese' }).click()
  await page.getByRole('textbox', { name: 'Mặt trước · từ vựng Tên bộ thẻ' }).fill('Nature')
  await page.getByRole('button', { name: 'Tạo bộ thẻ' }).click()
  await expect(page).toHaveURL(/\/decks$/)

  await chooseDeckListAction(page, 'Tạo bộ thẻ')
  await expect(page.getByRole('combobox', { name: 'Mặt trước · từ vựng Ngôn ngữ' }).locator('[data-slot=select-value]')).toHaveText('English')
  await expect(page.getByRole('combobox', { name: 'Mặt sau · nghĩa Ngôn ngữ' }).locator('[data-slot=select-value]')).toHaveText('Vietnamese')
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)

  await page.getByRole('button', { name: 'Đảo hai ngôn ngữ' }).click()
  await expect(page.getByRole('combobox', { name: 'Mặt trước · từ vựng Ngôn ngữ' }).locator('[data-slot=select-value]')).toHaveText('Vietnamese')
  await expect(page.getByRole('combobox', { name: 'Mặt sau · nghĩa Ngôn ngữ' }).locator('[data-slot=select-value]')).toHaveText('English')
  await page.getByRole('textbox', { name: 'Mặt trước · từ vựng Tên bộ thẻ' }).fill('Từ vựng')
  await page.getByRole('button', { name: 'Tạo bộ thẻ' }).click()
  await expect(page).toHaveURL(/\/decks$/)
  await expect(deckRow(page, 'Từ vựng')).toBeVisible()
})
