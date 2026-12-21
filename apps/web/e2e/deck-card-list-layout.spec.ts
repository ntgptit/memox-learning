import { expect, test } from '@playwright/test'

import { createDeckWithCards, openSignedIn, seedCatalogue } from './support.js'

// Words, links and Korean phrases without spaces have no place to wrap: the card list must still fit a 360 px phone.

test.use({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' })
// The viewport is pinned to a phone width, so the desktop project would run the same test again.
test.skip(({ isMobile }) => !isMobile, 'the phone project covers a pinned phone viewport')

test('text without spaces wraps inside its tile and keeps the inline actions on screen', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Links', [
    ['harvest', 'mùa gặt'],
    ['https://example.com/a/very/long/path/that/never/breaks/anywhere?x=1', 'liên kết dài'],
    ['antidisestablishmentarianism_supercalifragilistic', 'từ ghép rất dài'],
    ['저는어제학교에서친구와함께공부했습니다그리고도서관에도갔습니다', 'câu tiếng Hàn không có khoảng trắng'],
  ])

  // Nothing makes the page scroll sideways.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)

  const tiles = page.getByRole('list', { name: 'Thẻ trong bộ' }).getByRole('listitem')
  await expect(tiles).toHaveCount(4)
  for (let index = 0; index < 4; index += 1) {
    const tile = tiles.nth(index)
    await tile.scrollIntoViewIfNeeded()
    const edges = await tile.evaluate((element) => {
      const tileRight = element.getBoundingClientRect().right
      const textRight = (span: Element) => {
        const range = document.createRange()
        range.selectNodeContents(span)
        return range.getBoundingClientRect().right
      }
      return {
        tileRight,
        viewport: window.innerWidth,
        texts: [...element.querySelectorAll('button span[lang]')].map(textRight),
        actions: [...element.querySelectorAll('button[aria-label]')].map((button) => button.getBoundingClientRect().right),
      }
    })
    expect(edges.tileRight, `tile ${index} fits the screen`).toBeLessThanOrEqual(edges.viewport)
    for (const right of edges.texts) expect(right, `text of tile ${index} stays inside its tile`).toBeLessThanOrEqual(edges.tileRight + 0.5)
    for (const right of edges.actions) expect(right, `actions of tile ${index} stay on screen`).toBeLessThanOrEqual(edges.viewport)
  }
})
