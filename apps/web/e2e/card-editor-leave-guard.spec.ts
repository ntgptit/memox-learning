import { expect, test } from '@playwright/test'

import { openSignedIn, seedCatalogue, chooseDeckCreate, openDeckFromList } from './support.js'

// Typed text in the card editor survives leaving by the navigation bar or the browser's Back only if the user says so.
test.use({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' })

test('leaving the card editor with typed text asks first, from the navigation bar and from the browser Back', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await page.getByRole('button', { name: 'Tạo bộ thẻ' }).click()
  await page.getByRole('textbox', { name: 'Mặt trước · từ vựng Tên bộ thẻ' }).fill('Guarded')
  await page.getByRole('combobox', { name: 'Mặt trước · từ vựng Ngôn ngữ' }).click()
  await page.getByRole('option', { name: 'English' }).click()
  await page.getByRole('combobox', { name: 'Mặt sau · nghĩa Ngôn ngữ' }).click()
  await page.getByRole('option', { name: 'Vietnamese' }).click()
  await page.getByRole('button', { name: 'Tạo bộ thẻ' }).click()
  await openDeckFromList(page, 'Guarded')
  await chooseDeckCreate(page, 'Thêm thẻ')

  const firstSide = page.getByRole('group', { name: 'Mặt trước · English' }).getByRole('textbox', { name: /Nội dung/ })
  await expect(firstSide).toBeFocused()
  const editorUrl = page.url()

  // Nothing typed: the browser's Back leaves at once.
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Guarded' })).toBeVisible()
  await page.goForward()
  await expect(firstSide).toBeFocused()

  // Typed: the browser's Back asks, and keeping the text stays on the editor.
  await page.keyboard.type('harvest')
  await page.goBack()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText('Bỏ thay đổi?')
  await dialog.getByRole('button', { name: 'Huỷ' }).click()
  await expect(page).toHaveURL(editorUrl)
  await expect(firstSide).toHaveValue('harvest')

  // The navigation bar asks too; discarding goes where the user was heading.
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).filter({ visible: true }).getByRole('link', { name: 'Thống kê' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Bỏ thay đổi' }).click()
  await expect(page).toHaveURL(/\/stats/)
})
