import { expect, test, type Page } from '@playwright/test'

import { createDeckWithCards, currentReviewPage, localRows, nextReviewCard, openSignedIn, seedCatalogue, deckStudyButton } from './support.js'

// The card font modifier (BR-GSES-025): one slider per language in a popover opened from the header, -5..10 around
// the default, 2 px per step, applied to the card texts of that language in every game and kept after a reload.

const CARDS = [
  ['harvest', 'mùa gặt'],
  ['meadow', 'đồng cỏ'],
  ['stream', 'suối'],
] as const

const fontSize = (page: Page, text: string) =>
  page.getByText(text, { exact: true }).first().evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize))

async function openFontPopover(page: Page) {
  await page.getByRole('button', { name: 'Cỡ chữ thẻ' }).click()
  const popover = page.getByRole('dialog', { name: 'Cỡ chữ thẻ' })
  await expect(popover).toBeVisible()
  // The popover zooms in: measure it once it has settled (a box measured mid-animation is scaled).
  await popover.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)))
  return popover
}

test('the card font changes one language at a time, in every game, and is kept', async ({ page, isMobile }) => {
  test.slow()
  if (isMobile) await page.setViewportSize({ width: 360, height: 640 })
  // The sandbox has no backend: its sync-problem dialog would make the page inert after a reload.
  await page.addLocatorHandler(page.locator('[role=dialog]').filter({ hasText: 'Đồng bộ đang gặp sự cố' }), () => page.keyboard.press('Escape'))
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Font', CARDS)
  await deckStudyButton(page).click()
  await expect(currentReviewPage(page).getByText('harvest', { exact: true })).toBeVisible()

  const word = await fontSize(page, 'harvest')
  const meaning = await fontSize(page, 'mùa gặt')

  // The popover stays on screen and has one slider per language of the card.
  const popover = await openFontPopover(page)
  const viewport = page.viewportSize()!
  const box = (await popover.boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width)
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height)
  const sliders = popover.getByRole('slider')
  await expect(sliders).toHaveCount(2)
  await expect(sliders.first()).toHaveAttribute('aria-valuenow', '3')

  // Two steps up on the first language (English): +4 px on its texts only. The arrow keys move the slider, not the game.
  await sliders.first().focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(sliders.first()).toHaveAttribute('aria-valuenow', '5')
  expect(await fontSize(page, 'harvest')).toBeCloseTo(word + 4, 1)
  expect(await fontSize(page, 'mùa gặt')).toBeCloseTo(meaning, 1)
  await expect(currentReviewPage(page).getByText('harvest', { exact: true })).toBeVisible()

  // The second language (Vietnamese) goes the other way, 3 steps down: -6 px on the meaning only.
  await sliders.last().focus()
  for (let step = 0; step < 3; step += 1) await page.keyboard.press('ArrowLeft')
  expect(await fontSize(page, 'mùa gặt')).toBeCloseTo(meaning - 6, 1)
  expect(await fontSize(page, 'harvest')).toBeCloseTo(word + 4, 1)
  await expect.poll(() => localRows(page, "SELECT value FROM user_preferences WHERE key = 'game.card_font'")).toEqual([{ value: '{"en":5,"vi":0}' }])
  await page.keyboard.press('Escape')
  await expect(popover).toBeHidden()

  // The size follows the language into the next game (Match: English tiles in the first column, Vietnamese in the second).
  for (let card = 0; card < CARDS.length; card += 1) await nextReviewCard(page)
  const tiles = page.getByRole('list', { name: 'Từ cần ghép' })
  await expect(tiles).toBeVisible()
  const tile = (list: ReturnType<Page['getByRole']>, text: string) => list.getByText(text, { exact: true }).evaluate((e) => Number.parseFloat(getComputedStyle(e).fontSize))
  const meanings = page.getByRole('list', { name: 'Nghĩa', exact: true })
  const matchWord = await tile(tiles, 'harvest')
  expect(matchWord).toBeCloseTo(20 + 4, 1) // text-xl is 20px, +4
  // text-sm is 14px: -6 px would leave 8 px, so the 10 px floor holds.
  expect(await tile(meanings, 'mùa gặt')).toBeCloseTo(10, 1)

  // After a reload the saved sizes are applied again. The session resumes from its stored snapshot, so wait until the
  // snapshot is at Match: under load it is written after the screen moves on, and a reload before that resumes Review.
  await expect
    .poll(() => localRows(page, "SELECT json_extract(state, '$.currentStep') AS step FROM study_sessions WHERE status = 'active'"))
    .toEqual([{ step: 'match' }])
  await page.reload()
  await expect(page.getByRole('list', { name: 'Từ cần ghép' })).toBeVisible()
  expect(await tile(page.getByRole('list', { name: 'Từ cần ghép' }), 'harvest')).toBeCloseTo(24, 1)
  await expect(page.getByRole('button', { name: 'Cỡ chữ thẻ' })).toBeEnabled()
})

test('the lowest size keeps texts readable', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 360, height: 640 })
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Small', CARDS.slice(0, 1))
  await deckStudyButton(page).click()
  const popover = await openFontPopover(page)
  const sliders = popover.getByRole('slider')
  await sliders.last().focus()
  await page.keyboard.press('Home')
  await expect(sliders.last()).toHaveAttribute('aria-valuenow', '-5')
  // The meaning is 20 px at the design size (text-xl); -16 px would leave 4 px: the floor of 10 px holds.
  expect(await fontSize(page, 'mùa gặt')).toBeGreaterThanOrEqual(10)
})

test('a press on the bar moves the thumb there and the keyboard focus is visible', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 360, height: 640 })
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Bar', CARDS.slice(0, 1))
  await deckStudyButton(page).click()
  const popover = await openFontPopover(page)
  const slider = popover.getByRole('slider').first()

  // The touch target is the whole 44 px bar: a press near either end sets the end value, not only a press on the thumb.
  // The popover zooms in for 100 ms (scale 0.95 to 1): measure once it has settled.
  const barLocator = popover.locator('[data-slot=slider]').first()
  await expect.poll(async () => (await barLocator.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  const bar = (await barLocator.boundingBox())!
  await page.mouse.click(bar.x + bar.width - 3, bar.y + bar.height / 2)
  await expect(slider).toHaveAttribute('aria-valuenow', '10')
  await page.mouse.click(bar.x + 3, bar.y + bar.height / 2)
  await expect(slider).toHaveAttribute('aria-valuenow', '-5')

  // Opened with the keyboard, the popover focuses its first slider and draws a ring around its thumb (the focus is on
  // the input inside the thumb); Tab then reaches the second slider.
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Cỡ chữ thẻ' }).focus()
  await page.keyboard.press('Enter')
  await expect(slider).toBeFocused()
  const ring = await slider.evaluate((element) => {
    const style = getComputedStyle(element.closest('[data-slot=slider-thumb]')!)
    // An outline (legacy controls) or the official focus ring (a box-shadow) must be drawn.
      return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2 ? 'outline' : style.boxShadow !== 'none' ? 'ring' : 'none'
  })
  expect(['outline', 'ring']).toContain(ring)
  await page.keyboard.press('Tab')
  await expect(popover.getByRole('slider').last()).toBeFocused()
})
