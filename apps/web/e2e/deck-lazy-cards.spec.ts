import { expect, test } from '@playwright/test'

import { createDeckWithCards, localSql, openSignedIn, seedCatalogue } from './support.js'

// (The seeded cards are dated far ahead so the first card made in the app stays first and word350 is last.)
// A long deck on a 360 px phone: the page shows the first cards at once and reads the rest as the end of the list nears.
test.use({ viewport: { width: 360, height: 740 }, reducedMotion: 'reduce' })
// The viewport is pinned to a phone width, so the desktop project would run the same test again.
test.skip(({ isMobile }) => !isMobile, 'the phone project covers a pinned phone viewport')

test('a long deck shows its first page, keeps the real total, and reads more while scrolling', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Long', [['seed', 'hạt']])
  const deckId = page.url().split('/').pop()
  const gen = 'WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 350)'
  await localSql(page, `${gen} INSERT INTO cards (id, deck_id, created_at, updated_at) SELECT 'p' || i, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 4102444800 + i, 'unixepoch'), '2026-01-01T00:00:00.000Z' FROM n`, [deckId])
  await localSql(page, `${gen} INSERT INTO card_sides (id, card_id, side, text, created_at, updated_at) SELECT 'p' || i || 'a', 'p' || i, 'first', 'word' || i, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z' FROM n`)
  await localSql(page, `${gen} INSERT INTO card_sides (id, card_id, side, text, created_at, updated_at) SELECT 'p' || i || 'b', 'p' || i, 'second', 'nghia' || i, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z' FROM n`)

  const rows = page.getByRole('list', { name: 'Thẻ trong bộ' }).getByRole('listitem')
  // The total counts every card; only the first page is on the page.
  await expect(page.getByText('351 thẻ', { exact: true })).toBeVisible()
  await expect(rows).toHaveCount(100)

  // Scrolling to the end reads the next pages, until every card is there.
  for (let step = 0; step < 6; step += 1) {
    if ((await rows.count()) === 351) break
    await page.keyboard.press('End')
    await page.waitForTimeout(300)
  }
  await expect(rows).toHaveCount(351)
  await expect(rows.last()).toContainText('word350')
})
