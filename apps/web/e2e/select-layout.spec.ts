import { expect, test, type Page } from '@playwright/test'

import { createDeckWithCards, openSignedIn, seedCatalogue } from './support.js'

// The Select list on a phone (2026-11-14): a touch opens it below the field, where a list only as wide as the field cut
// its options and ran them under the check. It is as wide as its longest option, inside the screen, every option clear
// of the check. Layout, so a browser test; a 360px phone as in the owner's screenshots.

async function expectListFits(page: Page) {
  const listbox = page.getByRole('listbox')
  await expect(listbox).toBeVisible()
  const layout = await listbox.evaluate((box) => {
    const list = box.getBoundingClientRect()
    return {
      list: { left: list.left, right: list.right },
      viewport: window.innerWidth,
      options: [...box.querySelectorAll('[role="option"]')].map((option) => {
        const text = (option.firstElementChild as HTMLElement).getBoundingClientRect()
        const check = option.querySelector('svg')?.getBoundingClientRect()
        return { label: option.textContent, textRight: text.right, checkLeft: check?.left ?? null, optionRight: option.getBoundingClientRect().right }
      }),
    }
  })
  expect(layout.list.left).toBeGreaterThanOrEqual(0)
  expect(layout.list.right).toBeLessThanOrEqual(layout.viewport)
  for (const option of layout.options) {
    expect(option.textRight, option.label ?? '').toBeLessThanOrEqual(option.optionRight)
    if (option.checkLeft !== null) expect(option.textRight, option.label ?? '').toBeLessThanOrEqual(option.checkLeft)
  }
  await page.keyboard.press('Escape')
}

test.beforeEach(async ({ page }, testInfo) => {
  // A touch on a 360px phone: only the mobile project has touch (hasTouch), so a tap needs it.
  test.skip(testInfo.project.name !== 'mobile', 'needs touch; the phone project has it')
  await page.setViewportSize({ width: 360, height: 780 })
})

test('a settings choice beside its label opens a list whose options clear the check', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await page.goto('/settings/review')
  await page.getByRole('combobox', { name: 'Thứ tự ôn' }).tap()
  await expectListFits(page)
})

test('the deck sort at the right edge opens a list inside the screen', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Nature', [['harvest', 'mùa gặt']])
  await page.goto('/decks')
  await createDeckWithCards(page, 'River', [['river', 'sông']])
  await page.goto('/decks')
  // The deck list's sort is a DropdownMenu of radio items (SCR-C-DECK-LIST), not a Select: the menu must stay inside the screen.
  await page.getByRole('button', { name: /^Sắp xếp:/ }).tap()
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  await expect(menu.getByRole('menuitemradio')).not.toHaveCount(0)
  const box = await menu.boundingBox()
  const viewport = page.viewportSize()
  expect(box !== null && viewport !== null && box.x >= 0 && box.x + box.width <= viewport.width).toBe(true)
  await page.keyboard.press('Escape')
})
