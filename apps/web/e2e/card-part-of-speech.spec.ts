import { expect, test } from '@playwright/test'

import { createDeckWithCards, openSignedIn, seedCatalogue } from './support.js'

// WBS 2.8, scene 3 of the demo flow: the part of speech picked for a card is kept.
test('a card keeps the part of speech chosen for it', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Nature', [['harvest', 'mùa gặt']])

  const openCard = async () => {
    await page.getByRole('list', { name: 'Thẻ trong bộ' }).getByRole('button', { name: /^harvest/ }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Sửa thẻ' })).toBeVisible()
    // The part of speech sits in the collapsed "details" part of the editor, which opens by itself once a card has any.
    const details = page.getByRole('button', { name: 'Phiên âm, ví dụ, ghi chú' })
    if ((await details.getAttribute('aria-expanded')) === 'false') await details.click()
    return page.getByRole('combobox', { name: 'Loại từ' })
  }

  const partOfSpeech = await openCard()
  // The official trigger also holds Base UI's hidden icon glyph: read the value part.
  await expect(partOfSpeech.locator('[data-slot=select-value]')).toHaveText('Không chọn')
  await partOfSpeech.click()
  await expect(page.getByRole('option')).toHaveText(['Không chọn', 'v.', 'n.', 'adj.'])
  await page.getByRole('option', { name: 'n.', exact: true }).click()
  await page.getByRole('button', { name: 'Lưu thẻ' }).click()
  await expect(page.getByRole('list', { name: 'Thẻ trong bộ' })).toBeVisible()

  await expect((await openCard()).locator('[data-slot=select-value]')).toHaveText('n.')
})
