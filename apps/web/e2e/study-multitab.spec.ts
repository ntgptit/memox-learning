import { expect, test, type Page } from '@playwright/test'

import { createDeckWithCards, currentReviewPage, deckStudyButton, localRows, localSql, nextReviewCard, openSignedIn, reviewPager, seedCatalogue } from './support.js'

// One study session, two places (docs/product/features/session-multitab.md, AC-M1..M12): a second tab asks before it takes
// the session from the first, and a save that arrives from another device stops the game with a dialog. Two pages of one
// browser context share the origin and so the database; the other device is played by a row written with `localSql`.
// Phone project only (the swipe is a touch gesture).

test.skip(({ isMobile }) => !isMobile, 'a touch swipe needs the phone project')

const CARDS = [
  ['harvest', 'mùa gặt'],
  ['meadow', 'đồng cỏ'],
] as const

const BUSY = 'Phiên học này đang mở ở tab khác'
const LOST = 'Phiên học này đã chuyển sang tab khác'
const FOREIGN = 'Phiên học này vừa được học tiếp trên thiết bị khác'
const FINISHED = 'Phiên học này đã kết thúc trên thiết bị khác'

const dialog = (page: Page, name: string) => page.getByRole('alertdialog', { name })
const anyDialog = (page: Page) => page.getByRole('alertdialog')
const sessions = (page: Page) => localRows(page, 'SELECT id, status, revision FROM study_sessions ORDER BY id') as Promise<{ id: string; status: string; revision: number }[]>
const revisionOf = async (page: Page) => ((await localRows(page, 'SELECT revision FROM study_sessions')) as { revision: number }[])[0]!.revision

/** Opens the Review game of a new deck of two cards, and returns the address of the study screen. */
async function startStudy(page: Page): Promise<string> {
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Nature', CARDS.map(([word, meaning]) => [word, meaning] as [string, string]))
  await deckStudyButton(page).click()
  await expect(page.getByRole('button', { name: 'Thoát phiên học' })).toBeVisible()
  await expect(reviewPager(page)).toBeVisible()
  await expect.poll(async () => (await sessions(page)).length).toBe(1)
  return page.url()
}

/** A second tab of the same browser, signed in the same way. */
async function openSecondTab(page: Page, url: string): Promise<Page> {
  const other = await page.context().newPage()
  await openSignedIn(other, '/decks')
  await other.goto(url)
  return other
}

test('a second tab asks first, then takes the session; the first tab stops and writes nothing more', async ({ page }) => {
  test.slow()
  const url = await startStudy(page)
  const before = await sessions(page)
  const second = await openSecondTab(page, url)

  // AC-M1: the second tab asks, shows no game and writes nothing.
  await expect(dialog(second, BUSY)).toBeVisible()
  await expect(reviewPager(second)).toHaveCount(0)
  expect(await sessions(second)).toEqual(before)
  await expect(anyDialog(page)).toHaveCount(0)

  // AC-M2: "Học ở tab này" takes it; the first tab is blocked.
  await dialog(second, BUSY).getByRole('button', { name: 'Học ở tab này' }).click()
  await expect(reviewPager(second)).toBeVisible()
  await expect(dialog(page, LOST)).toBeVisible()
  await expect(reviewPager(page)).toHaveCount(0)
  expect(await sessions(second)).toEqual(before)

  // AC-M3: from now on only the second tab writes.
  const revision = await revisionOf(second)
  await page.waitForTimeout(1500)
  expect(await revisionOf(second)).toBe(revision)
  await nextReviewCard(second)
  await expect.poll(() => revisionOf(second)).toBeGreaterThan(revision)
  await expect(dialog(page, LOST)).toBeVisible()

  // AC-M5: the first tab takes it back, from the database (the card the second tab left is already counted), and the second is blocked.
  await dialog(page, LOST).getByRole('button', { name: 'Học ở tab này' }).click()
  await expect(reviewPager(page)).toBeVisible()
  await expect(currentReviewPage(page).getByText('meadow', { exact: true })).toBeVisible()
  await expect(dialog(second, LOST)).toBeVisible()
  expect(await sessions(page)).toHaveLength(1)
})

test('"Quay lại" in the second tab leaves, and the first tab goes on undisturbed', async ({ page }) => {
  const url = await startStudy(page)
  const before = await sessions(page)
  const second = await openSecondTab(page, url)
  await expect(dialog(second, BUSY)).toBeVisible()
  await dialog(second, BUSY).getByRole('button', { name: 'Quay lại' }).click()
  await expect(dialog(second, BUSY)).toBeHidden()
  await expect(second.getByRole('list', { name: 'Thẻ trong bộ' })).toBeVisible()
  // AC-M4: nothing was written and the first tab was not touched.
  expect(await sessions(page)).toEqual(before)
  await expect(anyDialog(page)).toHaveCount(0)
  await expect(reviewPager(page)).toBeVisible()
  await nextReviewCard(page)
  await expect.poll(() => revisionOf(page)).toBeGreaterThan(before[0]!.revision)
})

test('a tab that was closed no longer holds the session: the next tab opens it without asking', async ({ page }) => {
  const url = await startStudy(page)
  const second = await page.context().newPage()
  await openSignedIn(second, '/decks')
  // The first tab goes away (AC-M6): its lock goes with it.
  await page.close()
  await second.goto(url)
  await expect(reviewPager(second)).toBeVisible()
  await expect(anyDialog(second)).toHaveCount(0)
})

test('a save from another device stops the game; "Tiếp tục ở đây" goes on, "Dùng tiến độ mới" rebuilds from the snapshot', async ({ page }) => {
  test.slow()
  await startStudy(page)
  // One card is left behind (counted, saved): our own save raises no warning (AC-M12).
  await nextReviewCard(page)
  await expect.poll(() => localRows(page, 'SELECT count(*) AS n FROM card_completed_games')).toEqual([{ n: 1 }])
  await page.waitForTimeout(800)
  await expect(anyDialog(page)).toHaveCount(0)
  await expect(page.getByText('đồng cỏ', { exact: true }).first()).toBeVisible()

  // AC-M9: the other device saved the same session with a later revision.
  const start = await revisionOf(page)
  await localSql(page, 'UPDATE study_sessions SET revision = revision + 3, updated_at = ?', [new Date().toISOString()])
  await expect(dialog(page, FOREIGN)).toBeVisible()
  await expect(reviewPager(page)).toHaveCount(0)

  // AC-M10: "Tiếp tục ở đây" keeps what was on show, and the next save overwrites with a later revision.
  await dialog(page, FOREIGN).getByRole('button', { name: 'Tiếp tục ở đây' }).click()
  await expect(dialog(page, FOREIGN)).toBeHidden()
  await expect(reviewPager(page)).toBeVisible()
  // The card on show is still the second one (the game remounts on the pages not counted yet, so its label restarts).
  await expect(currentReviewPage(page).getByText('meadow', { exact: true })).toBeVisible()
  await nextReviewCard(page)
  await expect(page.getByRole('list', { name: 'Từ cần ghép' })).toBeVisible()
  await expect.poll(() => revisionOf(page)).toBeGreaterThan(start + 3)

  // AC-M10: "Dùng tiến độ mới" rebuilds from the row (Match goes on from the snapshot).
  await localSql(page, 'UPDATE study_sessions SET revision = revision + 5, updated_at = ?', [new Date().toISOString()])
  await expect(dialog(page, FOREIGN)).toBeVisible()
  await expect(page.getByRole('list', { name: 'Từ cần ghép' })).toHaveCount(0)
  await dialog(page, FOREIGN).getByRole('button', { name: 'Dùng tiến độ mới' }).click()
  await expect(dialog(page, FOREIGN)).toBeHidden()
  await expect(page.getByRole('list', { name: 'Từ cần ghép' })).toBeVisible()
})

for (const [name, change] of [
  ['finished', "UPDATE study_sessions SET status = 'completed', completed_at = started_at, revision = revision + 1, updated_at = ?"],
  ['deleted', 'DELETE FROM study_sessions WHERE ?1 IS NOT NULL'],
] as const) {
  test(`a session ${name} on another device says so, and "Đóng" leaves the game`, async ({ page }) => {
    await startStudy(page)
    await localSql(page, change, [new Date().toISOString()])
    await expect(dialog(page, FINISHED)).toBeVisible()
    await expect(reviewPager(page)).toHaveCount(0)
    // AC-M11: one button; closing leaves the study screen.
    await expect(dialog(page, FINISHED).getByRole('button')).toHaveCount(1)
    await dialog(page, FINISHED).getByRole('button', { name: 'Đóng' }).click()
    await expect(dialog(page, FINISHED)).toBeHidden()
    await expect(page.getByRole('list', { name: 'Thẻ trong bộ' })).toBeVisible()
  })
}
