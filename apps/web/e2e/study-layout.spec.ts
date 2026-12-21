import { expect, test, type Page } from '@playwright/test'

import { createDeckWithCards, currentReviewPage, nextReviewCard, openSignedIn, seedCatalogue, deckStudyButton } from './support.js'

const CARDS = [
  ['researcher', 'Researcher / Nhà nghiên cứu (Danh từ, người làm nghiên cứu, âm Hán Việt: Nghiên cứu giả; Nghiên: tìm tòi, Cứu: khảo sát, Giả: người)'],
  ['night', 'Night / Ban đêm'],
  ['sleep', 'Deep sleep / Giấc ngủ sâu (Danh từ, trạng thái ngủ ngon không bị gián đoạn)'],
  ['faith', 'Faith / Niềm tin (Danh từ, sự tin tưởng vào người khác hoặc tổ chức)'],
  ['missing', 'Missing person / Người mất tích'],
] as const

async function expectGame(page: Page, name: string, percent: number) {
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  await expect(page.getByRole('progressbar', { name: 'Tiến độ phiên học' })).toHaveAttribute('aria-valuenow', String(percent))
}

async function expectFitsViewport(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight)).toBe(true)
}

async function startSession(page: Page, isMobile: boolean, cards: readonly (readonly [string, string])[]) {
  if (isMobile) await page.setViewportSize({ width: 360, height: 640 })
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Layout', cards.map(([word, meaning]) => [word, meaning] as [string, string]))
  await deckStudyButton(page).click()
  // The deck page shows the word too (preview, list): wait until the session's page has replaced it.
  await expect(page.getByRole('button', { name: 'Thoát phiên học' })).toBeVisible()
}

// The study frame of the phone wireframe: the whole screen (no bottom navigation), the game's name as the
// title, one progress bar with the session's percentage, and each game fitting the screen without scrolling.
test('Review takes the whole screen, names the game, fits the viewport and shows a focus ring on its controls', async ({ page, isMobile }, testInfo) => {
  await startSession(page, isMobile, CARDS.slice(0, 2))

  await expectGame(page, 'Xem lại', 0)
  await expect(page.getByRole('progressbar', { name: 'Tiến độ phiên học' })).toHaveAttribute('aria-valuenow', '0')
  if (isMobile) await expect(page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true')).toHaveCount(0)
  await expectFitsViewport(page)
  await page.screenshot({ path: testInfo.outputPath('review.png') })

  // Keyboard focus must be visible: Tailwind v4's `outline-none` once set outline-style to none for every ring (axe cannot see it).
  for (const name of ['Thoát phiên học', 'Cỡ chữ thẻ', 'Tuỳ chọn']) {
    for (let press = 0; press < 12; press += 1) {
      await page.keyboard.press('Tab')
      if ((await page.evaluate(() => (document.activeElement?.textContent || document.activeElement?.getAttribute('aria-label') || '').trim())).startsWith(name)) break
    }
    const ring = await page.evaluate(() => {
      const style = getComputedStyle(document.activeElement!)
      // An outline (legacy controls) or the official focus ring (a box-shadow) must be drawn.
      return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2 ? 'outline' : style.boxShadow !== 'none' ? 'ring' : 'none'
    })
    expect(['outline', 'ring'], `focus ring of "${name}"`).toContain(ring)
  }
  await expect(currentReviewPage(page).getByText(CARDS[0][0], { exact: true })).toBeVisible()

  // Leaving brings the navigation back.
  await page.getByRole('button', { name: 'Thoát phiên học' }).click()
  await expect(page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true')).toBeVisible()
})

// Match and Guess with five cards (long meanings): each fits the screen, its tiles are equal and the answers are never cut.
// Review is passed with the arrow key: the swipe itself is the subject of review-pager.spec.ts.
test('Match and Guess fit the viewport with five cards and long meanings', async ({ page, isMobile }, testInfo) => {
  await startSession(page, isMobile, CARDS)
  for (let index = 0; index < CARDS.length; index += 1) await nextReviewCard(page, page, { key: true })

  await expectGame(page, 'Ghép đôi', 20)
  await expectFitsViewport(page)
  for (const [word, meaning] of CARDS) {
    await page.getByRole('list', { name: 'Từ cần ghép' }).getByRole('button', { name: word }).click()
    await page.getByRole('list', { name: 'Nghĩa', exact: true }).getByRole('button', { name: meaning }).click()
  }

  await expectGame(page, 'Đoán', 40)
  const options = page.getByRole('group', { name: 'Các đáp án' }).getByRole('button')
  await expect(options).toHaveCount(5)
  const heights = await options.evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().height))
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(1)
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(44)
  const last = (await options.last().boundingBox())!
  expect(last.y + last.height).toBeLessThanOrEqual(page.viewportSize()!.height)
  await expectFitsViewport(page)
  await page.screenshot({ path: testInfo.outputPath('guess.png') })
  // A long answer is clamped to whole lines, never cut through a line by the row's edge: 3 lines only where a row holds
  // them (2026-11-14: at 740-820px the third line was cut). 1px of slack for rounding.
  if (isMobile) {
    for (const height of [640, 740, 800, 840]) {
      await page.setViewportSize({ width: 360, height })
      await expect(async () => {
        const cut = await options.evaluateAll((buttons) =>
          buttons.map((button) => {
            const text = button.querySelector('span[lang]')!.getBoundingClientRect()
            return Math.round(text.bottom - (button.getBoundingClientRect().bottom - parseFloat(getComputedStyle(button).paddingBottom)))
          }),
        )
        expect(Math.max(...cut), `an answer cut at ${height}px`).toBeLessThanOrEqual(1)
      }).toPass({ timeout: 2000 })
    }
    await page.setViewportSize({ width: 360, height: 640 })
  }

  // Leaving brings the navigation back.
  await page.getByRole('button', { name: 'Thoát phiên học' }).click()
  await expect(page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true')).toBeVisible()
})
