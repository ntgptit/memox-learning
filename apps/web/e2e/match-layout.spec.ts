import { expect, test, type Page } from '@playwright/test'

import { createDeckWithCards, currentReviewPage, deckMoreMode, deckStudyButton, installSpeech, localRows, localSql, nextReviewCard, openMoreModes, openSignedIn, seedCatalogue } from './support.js'

const meanings = [
  'Financial resources, funds / Nguồn tài chính, nguồn vốn (Danh từ, chỉ nguồn tiền để chi cho việc gì; Hán Việt: Tài nguyên – Tài: Của cải, tiền bạc; Nguyên: Nguồn, nguồn gốc)',
  'To prove / Chứng minh',
  'To run, to jump / Chạy, nhảy (Động từ, chỉ hành động chạy hoặc nhảy)',
  'To reorganize, to improve a system / Chỉnh đốn, hoàn thiện hệ thống và sắp xếp lại trật tự để hoạt động tốt hơn',
  'Less / Ít hơn, kém',
]

test('Match fits five equally sized pairs in the viewport and clamps long meanings', async ({ page, isMobile }, testInfo) => {
  if (isMobile) await page.setViewportSize({ width: 360, height: 640 })
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Match layout', meanings.map((meaning, i) => [`word${i + 1}`, meaning] as const))
  await deckStudyButton(page).click()
  // The deck page shows the word too (preview, list): wait until the session's page has replaced it.
  await expect(page.getByRole('button', { name: 'Thoát phiên học' })).toBeVisible()
  for (let i = 1; i <= 5; i += 1) {
    await expect(currentReviewPage(page).getByText(`word${i}`, { exact: true })).toBeVisible()
    await nextReviewCard(page)
  }
  const source = page.getByRole('list', { name: 'Từ cần ghép' })
  const target = page.getByRole('list', { name: 'Nghĩa', exact: true })
  await expect(source.getByRole('button')).toHaveCount(5)
  await expect(target.getByRole('button')).toHaveCount(5)
  const bounds = await source.getByRole('button').evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().height))
  const targetBounds = await target.getByRole('button').evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().height))
  expect(Math.max(...bounds, ...targetBounds) - Math.min(...bounds, ...targetBounds)).toBeLessThanOrEqual(1)
  expect(Math.min(...bounds)).toBeGreaterThanOrEqual(44)
  const last = (await target.getByRole('button').last().boundingBox())!
  // The study screen takes the whole phone screen: no bottom navigation over the board.
  if (isMobile) await expect(page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true')).toHaveCount(0)
  expect(last.y + last.height).toBeLessThanOrEqual(page.viewportSize()!.height)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  const longMeaning = target.getByText(meanings[0]!, { exact: true })
  // Meanings wrap, centred; one longer than the tile is clamped to four lines.
  await expect(longMeaning).toHaveCSS('-webkit-line-clamp', '4')
  await expect(longMeaning).toHaveCSS('text-align', 'center')
  expect(await longMeaning.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true)
  const shortMeaning = target.getByText(meanings[1]!, { exact: true })
  expect(await shortMeaning.evaluate((element) => element.scrollHeight <= element.clientHeight)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('match-five-rows.png') })
  // Clamping is visual only: the full label is still available and pair selection still works.
  await source.getByRole('button', { name: 'word1', exact: true }).click()
  await target.getByRole('button', { name: meanings[0], exact: true }).click()
  await expect(source.getByRole('button', { name: /word1/ })).toBeDisabled()
})

// Match as the APK plays it (match-apk-parity.md, AC-P1..P12): a right pair turns green at the touch and is counted at once,
// is read with the board locked, then fades out and stays as an invisible place; a wrong pair is red and locks for 0.7 s.

const PAIRS = [
  ['harvest', 'mùa gặt'],
  ['meadow', 'đồng cỏ'],
  ['orchard', 'vườn cây ăn quả'],
] as const

const source = (page: Page, word: string) => page.getByRole('list', { name: 'Từ cần ghép' }).getByRole('button', { name: word, exact: true })
const target = (page: Page, meaning: string) => page.getByRole('list', { name: 'Nghĩa', exact: true }).getByRole('button', { name: meaning, exact: true })
const counts = (page: Page) => localRows(page, 'SELECT right_count AS right, wrong_count AS wrong FROM study_day_pair_stats')
const allSpoken = (page: Page) => page.evaluate(() => (window as unknown as { __spoken?: string[] }).__spoken ?? [])
/** What was read since `from` readings ago (Review reads each card before Match starts). */
const spokenSince = async (page: Page, from: number) => (await allSpoken(page)).slice(from)

/** A session of `pairs` cards, taken through Review (with the arrow key) to the Match game. */
async function startMatch(page: Page, pairs: readonly (readonly [string, string])[] = PAIRS) {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Pairs', pairs.map(([word, meaning]) => [word, meaning] as [string, string]))
  await deckStudyButton(page).click()
  await expect(page.getByRole('button', { name: 'Thoát phiên học' })).toBeVisible()
  for (let card = 0; card < pairs.length; card += 1) await nextReviewCard(page, page, { key: true })
  await expect(page.getByRole('heading', { level: 1, name: 'Ghép đôi' })).toBeVisible()
}

test('a right pair is green and counted at the touch, read with the board locked, then fades out and keeps its place', async ({ page }) => {
  test.slow()
  await installSpeech(page, { speakMs: 1500 })
  await startMatch(page)
  const base = (await allSpoken(page)).length
  const meadow = source(page, 'meadow')
  const before = await meadow.boundingBox()

  await source(page, 'harvest').click()
  await target(page, 'mùa gặt').click()
  // At the touch (AC-P1, AC-P9): both tiles are in the "right" state and the answer is stored, before the reading is over.
  await expect(source(page, 'harvest')).toHaveAttribute('aria-pressed', 'true')
  await expect(target(page, 'mùa gặt')).toHaveAttribute('aria-pressed', 'true')
  await expect(source(page, 'harvest')).toHaveClass(/bg-success-soft/)
  await expect(target(page, 'mùa gặt')).toHaveClass(/bg-success-soft/)
  await expect.poll(() => counts(page), { timeout: 1000 }).toEqual([expect.objectContaining({ right: 1 })])
  // The vocabulary is read and the whole board is locked meanwhile (AC-P2).
  await expect.poll(() => spokenSince(page, base)).toEqual(['harvest'])
  await expect(meadow).toBeDisabled()
  await expect(target(page, 'đồng cỏ')).toBeDisabled()
  await expect(page.getByRole('status').filter({ hasText: 'Đúng' })).toHaveCount(1)

  // Read: the tiles go (invisible), the others are free again and none of them moved (AC-P2, AC-P10).
  await expect(source(page, 'harvest')).toBeHidden({ timeout: 5000 })
  await expect(target(page, 'mùa gặt')).toBeHidden()
  await expect(meadow).toBeEnabled()
  expect(await meadow.boundingBox()).toEqual(before)
})

test('with no voice for the language a right pair goes at once and the board is never locked', async ({ page }) => {
  await startMatch(page)
  await source(page, 'harvest').click()
  await target(page, 'mùa gặt').click()
  await expect(source(page, 'harvest')).toBeHidden({ timeout: 1500 })
  await expect(target(page, 'mùa gặt')).toBeHidden()
  await expect(source(page, 'meadow')).toBeEnabled()
  await expect.poll(() => counts(page)).toEqual([expect.objectContaining({ right: 1 })])
  expect(await allSpoken(page)).toEqual([])
})

test('a wrong pair is red, locks the board for 0.7 s, reads nothing and counts a wrong answer', async ({ page }) => {
  await installSpeech(page, { speakMs: 1500 })
  await startMatch(page)
  const base = (await allSpoken(page)).length
  await source(page, 'harvest').click()
  await target(page, 'đồng cỏ').click()
  await expect(source(page, 'harvest')).toHaveClass(/bg-destructive-soft/)
  await expect(target(page, 'đồng cỏ')).toHaveClass(/bg-destructive-soft/)
  await expect(source(page, 'orchard')).toBeDisabled()
  await expect(page.getByRole('status').filter({ hasText: 'Không phải một cặp' })).toHaveCount(1)
  await expect.poll(() => counts(page)).toEqual([expect.objectContaining({ wrong: 1 })])
  await page.waitForTimeout(250)
  await expect(source(page, 'orchard')).toBeDisabled()
  // After the lock nothing is chosen and the board is open again.
  await expect(source(page, 'orchard')).toBeEnabled({ timeout: 3000 })
  await expect(source(page, 'harvest')).toHaveAttribute('aria-pressed', 'false')
  await expect(target(page, 'đồng cỏ')).toHaveAttribute('aria-pressed', 'false')
  expect(await spokenSince(page, base)).toEqual([])
})

test('the last pair is read to the end before the next game shows', async ({ page }) => {
  test.slow()
  await installSpeech(page, { speakMs: 1500 })
  await startMatch(page, PAIRS.slice(0, 2))
  const base = (await allSpoken(page)).length
  await source(page, 'harvest').click()
  await target(page, 'mùa gặt').click()
  await source(page, 'meadow').click()
  await target(page, 'đồng cỏ').click()
  // The session has moved on at the touch, but the block stays on screen while its last pair is read (AC-P6, AC-P9).
  await page.waitForTimeout(500)
  await expect(page.getByRole('heading', { level: 1, name: 'Ghép đôi' })).toBeVisible()
  await expect(source(page, 'meadow')).toHaveClass(/bg-success-soft/)
  await expect(page.getByRole('heading', { level: 1, name: 'Đoán' })).toBeVisible({ timeout: 6000 })
  expect(await spokenSince(page, base)).toEqual(['harvest', 'meadow'])
})

test('Review mode plays Match the same way: green at the touch, gone when read, red and locked when wrong', async ({ page }) => {
  test.slow()
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Pairs', PAIRS.slice(0, 3).map(([word, meaning]) => [word, meaning] as [string, string]))
  // The cards are learned (Box 100): the "Check" mode asks them.
  await localSql(page, 'UPDATE card_progress SET box_id = (SELECT id FROM srs_boxes WHERE position = 100)')
  await openMoreModes(page)
  await deckMoreMode(page, /^Kiểm tra/).click()
  await page.getByRole('button', { name: /^Ghép đôi/ }).click()
  await expect(page.getByRole('list', { name: 'Từ cần ghép' })).toBeVisible()

  await source(page, 'harvest').click()
  await target(page, 'đồng cỏ').click()
  await expect(source(page, 'harvest')).toHaveClass(/bg-destructive-soft/)
  await expect(source(page, 'orchard')).toBeDisabled()
  await expect(source(page, 'orchard')).toBeEnabled({ timeout: 3000 })

  await source(page, 'harvest').click()
  await target(page, 'mùa gặt').click()
  await expect(source(page, 'harvest')).toBeHidden({ timeout: 2000 })
  await expect(target(page, 'mùa gặt')).toBeHidden()
  await expect(source(page, 'meadow')).toBeEnabled()
})
