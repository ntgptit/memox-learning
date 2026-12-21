import { expect, test } from '@playwright/test'

import { createDeckWithCards, openSignedIn, seedCatalogue } from './support.js'

// The edit screen: Save stays reachable below the settings sections, and a long text is kept whole.
test('edit card: the save bar stays in view and a long text wraps instead of being cut', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Nature', [['harvest', 'mùa gặt']])
  await page.getByRole('list', { name: 'Thẻ trong bộ' }).getByRole('button', { name: /^harvest/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sửa thẻ' })).toBeVisible()

  const back = page.getByRole('textbox', { name: /Nội dung/ }).nth(1)
  const oneLine = (await back.boundingBox())?.height ?? 0
  const long = 'một đoạn nghĩa rất dài '.repeat(12).trim()
  await back.fill(long)
  await expect(back).toHaveValue(long)
  expect((await back.boundingBox())?.height ?? 0).toBeGreaterThan(oneLine)
  // The desktop sidebar has its own status (the sync chip): the save bar's is the one in the page.
  await expect(page.getByRole('main').getByRole('status')).toHaveText('Có thay đổi chưa lưu')

  // Down at the end of the page (with the details section open: move and the other rare actions are in the "⋯" menu now) the
  // save button is still on screen.
  await page.getByRole('button', { name: 'Phiên âm, ví dụ, ghi chú' }).click()
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(page.getByRole('button', { name: 'Lưu thẻ' })).toBeInViewport({ ratio: 1 })
})
