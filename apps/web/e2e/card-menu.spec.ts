import { expect, test, type Page } from '@playwright/test'

import { createDeckWithCards, currentReviewPage, deckMenuItem, expectNoViolations, openSignedIn, seedCatalogue, deckStudyButton } from './support.js'

// The card's "⋯" menu and the in-game edit dialog on a 360 px phone (AGENTS.md: compact screens): the menu opens as a
// sheet, the dialog fits, nothing scrolls sideways, axe finds nothing, and an edit shows in the running game.

test.use({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' })
// The viewport is pinned to a phone width, so the desktop project would run the same test again.
test.skip(({ isMobile }) => !isMobile, 'the phone project covers a pinned phone viewport')

async function expectNoSidewaysScroll(page: Page, label: string) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow, `${label} scrolls sideways`).toBeLessThanOrEqual(0)
}

test('edit a card from the pencil on the card, and the game menu, on a phone', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Nature', [['harvest', 'mùa gặt']])

  await deckStudyButton(page).click()
  // The deck page shows the word too (preview, list): wait until the session's page has replaced it.
  await expect(page.getByRole('button', { name: 'Thoát phiên học' })).toBeVisible()
  await expect(page.getByText('harvest', { exact: true })).toBeVisible()
  await expectNoSidewaysScroll(page, 'learn')

  // The ⋮ menu of the game (five entries, in order); editing is the pencil on the card, no longer a menu entry.
  await page.getByRole('button', { name: 'Tuỳ chọn', exact: true }).click()
  await expect(deckMenuItem(page, 'Ẩn từ')).toBeVisible()
  await expect(deckMenuItem(page, 'Sao chép từ')).toBeVisible()
  await expect(deckMenuItem(page, 'Trợ giúp')).toBeVisible()
  await expectNoSidewaysScroll(page, 'game menu')
  await expectNoViolations(page, 'game menu')
  await page.keyboard.press('Escape')

  await currentReviewPage(page).getByRole('button', { name: 'Sửa thẻ' }).click()
  const dialog = page.getByRole('dialog', { name: 'Sửa thẻ' })
  await expect(dialog).toBeVisible()
  const box = await dialog.boundingBox()
  expect(box).not.toBeNull()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(360)
  await expectNoSidewaysScroll(page, 'edit dialog')
  await expectNoViolations(page, 'edit dialog')

  await dialog.getByRole('textbox').first().fill('harvests')
  await dialog.getByRole('button', { name: 'Lưu' }).click()
  await expect(dialog).toBeHidden()
  await expect(currentReviewPage(page).getByText('harvests', { exact: true })).toBeVisible()
})
