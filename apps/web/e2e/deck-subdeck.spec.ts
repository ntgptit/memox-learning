import { expect, test } from '@playwright/test'

import { chooseDeckCreate, createEmptyDeck, openSignedIn, seedCatalogue } from './support.js'

// WBS 2.7, scene 2 of the demo flow: from a deck page to a new sub-deck under it.
test('New sub-deck starts under its parent with the parent\'s languages', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  // A deck holds cards or sub-decks, so the parent stays empty.
  await createEmptyDeck(page, 'Nature')

  await chooseDeckCreate(page, 'Tạo bộ con')
  await expect(page).toHaveURL(/\/decks\/new\?parent=/)
  await expect(page.getByRole('combobox', { name: /Bộ thẻ cha/ }).locator('[data-slot=select-value]')).toHaveText('Nature')
  await expect(page.getByRole('combobox', { name: 'Mặt trước · từ vựng Ngôn ngữ' }).locator('[data-slot=select-value]')).toHaveText('English')
  await expect(page.getByRole('combobox', { name: 'Mặt sau · nghĩa Ngôn ngữ' }).locator('[data-slot=select-value]')).toHaveText('Vietnamese')
  await page.getByRole('textbox', { name: 'Mặt trước · từ vựng Tên bộ thẻ' }).fill('Plants')
  await page.getByRole('button', { name: 'Tạo bộ thẻ' }).click()

  await expect(page).toHaveURL(/\/decks\/[^/]+$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Nature' })).toBeVisible()
  await page.getByRole('button', { name: 'Plants', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Plants' })).toBeVisible()
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Nature' })).toBeVisible()
})
