import { expect, test } from '@playwright/test'

import { USER_ID, localSql, openSignedIn, seedCatalogue, deckRow } from './support.js'

// WBS 2.6 DoD: a deck of 1,000 cards opens fast and scrolls smoothly. The page reads
// its cards a page at a time (the first page at once, more as the end of the list
// nears) and rows off screen skip layout and paint (content-visibility).
// Thresholds are loose on purpose (shared CI machines); the measured numbers are
// attached to the report. Measured locally (2026-11-05): open 450–800 ms, scroll
// frames 17–18 ms on average (about 60 fps), worst 33 ms.

const DECK = '22222222-2222-4222-8222-222222222222'
const COUNT = 1000
// The first page of cards the deck page reads (FIRST_CARD_PAGE).
const FIRST_PAGE = 100

test('a deck of 1,000 cards opens and scrolls smoothly', async ({ page }, testInfo) => {
  test.slow()
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await localSql(
    page,
    "INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES (?, ?, 1, 2, 'Big deck', '', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')",
    [DECK, USER_ID],
  )
  // One statement per table through a recursive counter: 1,000 cards, 2,000 sides, 1,000 progress rows.
  const ids = `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${COUNT})`
  const cardId = "printf('33333333-3333-4333-8333-%012d', i)"
  await localSql(page, `${ids} INSERT INTO cards (id, owner_id, deck_id, created_at, updated_at) SELECT ${cardId}, ?, ?, printf('2026-01-01T00:00:%02d.%03dZ', i / 1000, i % 1000), '2026-01-01T00:00:00.000Z' FROM n`, [USER_ID, DECK])
  for (const [side, prefix] of [['first', 'word'], ['second', 'nghĩa']] as const) {
    await localSql(
      page,
      `${ids} INSERT INTO card_sides (id, owner_id, card_id, side, text, created_at, updated_at) SELECT printf('44444444-4444-4444-8444-%s%09d', ?, i), ?, ${cardId}, ?, printf('%s %d', ?, i), '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z' FROM n`,
      [side === 'first' ? '001' : '002', USER_ID, side, prefix],
    )
  }
  await localSql(
    page,
    `${ids} INSERT INTO card_progress (id, owner_id, box_id, attempt_count, success_count, is_excluded, last_answered_at, created_at, updated_at) SELECT ${cardId}, ?, '00000000-0000-4000-8000-000000000101', 0, 0, 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z' FROM n`,
    [USER_ID],
  )

  // Open the deck from the deck list (in-app navigation, as a learner does) and
  // time it inside the page. Rows are counted straight from the DOM: a role query
  // over 1,000 items costs Playwright seconds of accessibility work, not the app.
  await page.goto('/decks')
  // A tap on the deck's card opens its page, which is what is timed.
  const deckButton = deckRow(page, 'Big deck')
  await expect(deckButton).toBeVisible()
  await page.evaluate(() => {
    ;(window as unknown as { openStartedAt: number }).openStartedAt = performance.now()
  })
  await deckButton.click()
  const openMs = await page.evaluate(
    (count) =>
      new Promise<number>((resolve) => {
        const check = () => {
          const rows = document.querySelectorAll('ul[aria-label="Thẻ trong bộ"] > li').length
          if (rows === count) resolve(performance.now() - (window as unknown as { openStartedAt: number }).openStartedAt)
          else requestAnimationFrame(check)
        }
        check()
      }),
    FIRST_PAGE,
  )
  const list = page.getByRole('list', { name: 'Thẻ trong bộ' })
  // Vietnamese groups thousands with a dot: "1.000 thẻ".
  await expect(page.getByText(/ · 1\.000 thẻ$/)).toBeVisible()

  // Scroll from top to the very end while counting animation frames; the pages after the first are read on the way.
  const frames = await page.evaluate(async (count) => {
    const times: number[] = []
    let running = true
    const tick = (time: number) => {
      times.push(time)
      if (running) requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => resolve(null)))
    const rows = () => document.querySelectorAll('ul[aria-label="Thẻ trong bộ"] > li').length
    for (let y = 0; y <= document.documentElement.scrollHeight && rows() < count; y += 400) {
      window.scrollTo(0, y)
      await nextFrame()
    }
    // At the end of what is read, keep going down until every card is there.
    for (let step = 0; step < 200 && rows() < count; step += 1) {
      window.scrollTo(0, document.documentElement.scrollHeight)
      await nextFrame()
    }
    // Rows off screen are sized by an estimate (content-visibility) until drawn; a row with a "due" mark is taller, so
    // the page grows as the last rows are drawn: follow the end until it stops moving.
    for (let step = 0, height = -1; step < 20 && height !== document.documentElement.scrollHeight; step += 1) {
      height = document.documentElement.scrollHeight
      window.scrollTo(0, height)
      await nextFrame()
    }
    running = false
    const gaps = times.slice(1).map((time, index) => time - times[index]!)
    return { rows: rows(), count: gaps.length, worst: Math.max(...gaps), average: gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length }
  }, COUNT)
  expect(frames.rows).toBe(COUNT)
  await expect(list.getByRole('button', { name: /^word 1000/ })).toBeInViewport()

  await testInfo.attach('deck-scroll', { body: JSON.stringify({ openMs, ...frames }, null, 2), contentType: 'application/json' })
  console.log(`[deck-scroll] ${testInfo.project.name}: open ${openMs.toFixed(0)} ms, ${frames.count} frames, average ${frames.average.toFixed(1)} ms, worst ${frames.worst.toFixed(1)} ms`)
  expect(openMs).toBeLessThan(3000)
  expect(frames.average).toBeLessThan(50)
  expect(frames.worst).toBeLessThan(500)
})
