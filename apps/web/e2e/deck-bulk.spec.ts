import { expect, test } from '@playwright/test'

import { createDeckWithCards, holdWithTouch, openSignedIn, seedCatalogue } from './support.js'

// Selecting cards on the deck page on a 360 px phone: the count and selection controls on one row, every action behind one menu.
test.use({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' })
// The viewport is pinned to a phone width, so the desktop project would run the same test again.
test.skip(({ isMobile }) => !isMobile, 'the phone project covers a pinned phone viewport')

// The basic phone gesture: holding a card's row starts selecting with that card chosen (as on a deck card), the
// release does not open the card, and the selection's menu deletes it after asking.
test('a long press on a card starts selecting it, and its menu deletes it', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Nature', [['harvest', 'mùa gặt'], ['meadow', 'đồng cỏ']])

  const list = page.getByRole('list', { name: 'Thẻ trong bộ' })
  // A real touch held in place, as a finger does (the mouse is not how a phone is held).
  await holdWithTouch(page, list.getByRole('button', { name: /^harvest/ }))

  await expect(page).toHaveURL(/\/decks\/[^/?]+$/)
  const toolbar = page.getByRole('toolbar', { name: 'Thao tác với thẻ đã chọn' })
  await expect(toolbar.getByText('Đã chọn 1 thẻ')).toBeVisible()
  await expect(list.getByRole('button', { name: /harvest/ })).toHaveAttribute('aria-pressed', 'true')
  await expect(list.getByRole('button', { name: /meadow/ })).toHaveAttribute('aria-pressed', 'false')

  await toolbar.getByRole('button', { name: 'Xoá', exact: true }).click()
  const dialog = page.getByRole('alertdialog')
  await dialog.getByRole('button', { name: 'Xoá' }).click()
  await expect(dialog).toBeHidden()
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await expect(list).toContainText('meadow')
})
