import { expect, test, type Page } from '@playwright/test'

import {
  createDeckWithCards,
  currentReviewPage,
  deckMenuItem,
  deckStudyButton,
  installSpeech,
  localRows,
  localSql,
  nextReviewCard,
  openSignedIn,
  reviewPager,
  seedCatalogue,
  swipeReviewCard,
} from './support.js'

// The Review game as a pager (BUSINESS_RULES §3.1, review-apk-parity §8 AC-R*, §12 AC-F*): a swipe turns the page, a card is
// counted when it is left (either way), the page after the last card moves to the next game, the ⋮ menu has the entries of
// the game. Phone project only: the swipe is a touch gesture and the viewport is pinned.

test.use({ viewport: { width: 360, height: 740 }, reducedMotion: 'no-preference' })
test.skip(({ isMobile }) => !isMobile, 'a touch swipe needs the phone project')

const CARDS = [
  ['harvest', 'mùa gặt'],
  ['meadow', 'đồng cỏ'],
  ['orchard', 'vườn cây ăn quả'],
] as const

const TWO = CARDS.slice(0, 2)

async function startReview(page: Page, cards: readonly (readonly [string, string])[], { hints = false }: { hints?: boolean } = {}) {
  await openSignedIn(page, '/decks', { hints })
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Nature', cards.map(([word, meaning]) => [word, meaning] as [string, string]))
  await deckStudyButton(page).click()
  // The deck page shows the word too (preview, list): wait until the session's page has replaced it.
  await expect(page.getByRole('button', { name: 'Thoát phiên học' })).toBeVisible()
  await expect(reviewPager(page)).toBeVisible()
}

/** One page back: the swipe the other way, then wait for the page to change and the slide to land. */
async function previousReviewCard(page: Page) {
  const before = await currentReviewPage(page).getAttribute('aria-label')
  await swipeReviewCard(page, reviewPager(page), { from: 0.25, to: 0.75 })
  await expect.poll(() => currentReviewPage(page).getAttribute('aria-label')).not.toBe(before)
  await page.waitForTimeout(450)
}

const counted = (page: Page) => localRows(page, 'SELECT count(*) AS cards, count(DISTINCT game_id) AS games FROM card_completed_games')
const learning = (page: Page) => localRows(page, "SELECT count(*) AS n FROM study_day_cards WHERE status = 'learning'")
const shownLabel = (page: Page) => currentReviewPage(page).getAttribute('aria-label')

async function openGameMenu(page: Page) {
  await page.getByRole('button', { name: 'Tuỳ chọn', exact: true }).click()
}

const gameName = (page: Page) => page.getByRole('heading', { level: 1 })

test('a swipe turns the page in both directions and a card is counted once, when it is left', async ({ page }) => {
  test.slow()
  await startReview(page, CARDS)
  await expect(currentReviewPage(page).getByText('harvest', { exact: true })).toBeVisible()
  await expect(currentReviewPage(page).getByText('mùa gặt', { exact: true })).toBeVisible()
  expect(await shownLabel(page)).toBe('Thẻ 1 / 3')
  // Nothing is counted while the first page is shown (AC-R1).
  expect(await counted(page)).toEqual([{ cards: 0, games: 0 }])

  // Forward: the card left is counted (AC-R5), in both tables.
  await nextReviewCard(page)
  expect(await shownLabel(page)).toBe('Thẻ 2 / 3')
  await expect.poll(() => counted(page)).toEqual([{ cards: 1, games: 1 }])
  await expect.poll(() => learning(page)).toEqual([{ n: 1 }])

  // Back: the card left (the second) is counted too, whichever way it is left.
  await previousReviewCard(page)
  expect(await shownLabel(page)).toBe('Thẻ 1 / 3')
  await expect.poll(() => counted(page)).toEqual([{ cards: 2, games: 1 }])
  await expect.poll(() => learning(page)).toEqual([{ n: 2 }])

  // Leaving the first card again writes nothing more (AC-R6).
  await nextReviewCard(page)
  expect(await shownLabel(page)).toBe('Thẻ 2 / 3')
  await page.waitForTimeout(500)
  expect(await counted(page)).toEqual([{ cards: 2, games: 1 }])
  expect(await learning(page)).toEqual([{ n: 2 }])
})

test('a drag that stops halfway, or pulls before the first page, springs back without counting', async ({ page }) => {
  await startReview(page, CARDS)
  // Halfway: the finger lifts after a short pull (AC-R9).
  await swipeReviewCard(page, reviewPager(page), { from: 0.6, to: 0.5 })
  await page.waitForTimeout(700)
  expect(await shownLabel(page)).toBe('Thẻ 1 / 3')
  expect(await counted(page)).toEqual([{ cards: 0, games: 0 }])

  // Before the first page there is nothing to turn to (AC-R7): the page is pulled a little and comes back.
  await swipeReviewCard(page, reviewPager(page), { from: 0.25, to: 0.75 })
  await page.waitForTimeout(700)
  expect(await shownLabel(page)).toBe('Thẻ 1 / 3')
  await expect(currentReviewPage(page).getByText('harvest', { exact: true })).toBeVisible()
  expect(await counted(page)).toEqual([{ cards: 0, games: 0 }])
  expect(await learning(page)).toEqual([{ n: 0 }])
})

test('the page after the last card is empty and moves to the next game, counting every card', async ({ page }) => {
  test.slow()
  await startReview(page, CARDS)
  for (let card = 0; card < CARDS.length - 1; card += 1) await nextReviewCard(page)
  expect(await shownLabel(page)).toBe('Thẻ 3 / 3')
  expect(await counted(page)).toEqual([{ cards: 2, games: 1 }])

  // The end page: nothing to read, no buttons; choosing it ends Review and Match opens (AC-R8, AC-R17).
  await nextReviewCard(page)
  await expect(page.getByRole('list', { name: 'Từ cần ghép' })).toBeVisible()
  await expect(gameName(page)).toHaveText(/Ghép đôi/)
  await expect.poll(() => counted(page)).toEqual([{ cards: 3, games: 1 }])
  await expect.poll(() => learning(page)).toEqual([{ n: 3 }])
})

test('leaving with ← does not count the card on show, and reopening starts at the first card not counted', async ({ page }) => {
  test.slow()
  await startReview(page, CARDS)
  await nextReviewCard(page)
  await expect.poll(() => counted(page)).toEqual([{ cards: 1, games: 1 }])
  // On the second card: ← closes at once, with no question, and does not count it (AC-R12).
  await page.getByRole('button', { name: 'Thoát phiên học' }).click()
  await expect(page.getByRole('list', { name: 'Thẻ trong bộ' })).toBeVisible()
  expect(await counted(page)).toEqual([{ cards: 1, games: 1 }])

  await page.getByRole('region', { name: 'Việc cần làm của bộ' }).getByRole('button', { name: 'Tiếp tục' }).click()
  await page.getByRole('alertdialog', { name: 'Tiếp tục phiên học?' }).getByRole('button', { name: 'Tiếp tục' }).click()
  // The pages are the cards not counted: the card left before is gone, the one on show when leaving comes first (AC-R2).
  await expect(reviewPager(page)).toBeVisible()
  expect(await shownLabel(page)).toBe('Thẻ 1 / 2')
  await expect(currentReviewPage(page).getByText('meadow', { exact: true })).toBeVisible()
  expect(await counted(page)).toEqual([{ cards: 1, games: 1 }])
})

test('the progress shows a percentage that grows with every card counted', async ({ page }) => {
  test.slow()
  await startReview(page, CARDS)
  const percent = async () => Number(await page.getByRole('progressbar', { name: 'Tiến độ phiên học' }).getAttribute('aria-valuenow'))
  // No "n / N" and no bar of steps any more (AC-R20): the title is the game's name alone.
  await expect(gameName(page)).toHaveText('Xem lại')
  await expect(page.getByText(/^\d+ \/ \d+$/)).toHaveCount(0)
  const first = await percent()
  await nextReviewCard(page)
  await expect.poll(percent).toBeGreaterThan(first)
  const second = await percent()
  await nextReviewCard(page)
  await expect.poll(percent).toBeGreaterThan(second)
})

test('the swipe hint covers the cards only the first time, and a touch closes it without turning a page', async ({ page }) => {
  await startReview(page, CARDS, { hints: true })
  const hint = page.getByRole('button', { name: /vuốt sang trái/i })
  await expect(hint).toBeVisible()
  await hint.click()
  await expect(hint).toBeHidden()
  expect(await shownLabel(page)).toBe('Thẻ 1 / 3')
  expect(await counted(page)).toEqual([{ cards: 0, games: 0 }])

  // The flag was written before it showed: a reload (the session resumes) does not show it again (AC-R23).
  await page.reload()
  await expect(reviewPager(page)).toBeVisible()
  await page.waitForTimeout(500)
  await expect(hint).toBeHidden()
})

test('the ⋮ menu has the entries of each game, and the settings only where there are some', async ({ page }) => {
  test.slow()
  await installSpeech(page)
  await startReview(page, TWO)
  // The entries in order; "Cài đặt game" is disabled where a game has only the display style (AC-F2, AC-F5).
  const expectMenu = async (entries: string[], settings: 'enabled' | 'disabled') => {
    await openGameMenu(page)
    for (const name of entries) await expect(deckMenuItem(page, name)).toBeVisible()
    if (!entries.includes('Ẩn từ')) await expect(deckMenuItem(page, 'Ẩn từ')).toHaveCount(0)
    if (settings === 'enabled') await expect(deckMenuItem(page, 'Cài đặt game')).toBeEnabled()
    else await expect(deckMenuItem(page, 'Cài đặt game')).toBeDisabled()
    await page.keyboard.press('Escape')
    await expect(deckMenuItem(page, 'Trợ giúp')).toHaveCount(0)
  }
  const all = ['Ẩn từ', 'Đọc tự động', 'Sao chép từ', 'Cài đặt game', 'Trợ giúp']

  await expect(gameName(page)).toHaveText('Xem lại')
  await expectMenu(all, 'disabled')
  for (let card = 0; card < TWO.length; card += 1) await nextReviewCard(page)

  // Match: a block of cards, so there is no card to hide.
  await expect(gameName(page)).toHaveText(/Ghép đôi/)
  await expectMenu(all.filter((name) => name !== 'Ẩn từ'), 'disabled')
  for (const [word, meaning] of TWO) {
    await page.getByRole('list', { name: 'Từ cần ghép' }).getByRole('button', { name: word }).click()
    await page.getByRole('list', { name: 'Nghĩa', exact: true }).getByRole('button', { name: meaning }).click()
  }

  // Guess.
  await expect(page.getByRole('group', { name: 'Các đáp án' })).toBeVisible()
  await expectMenu(all, 'disabled')
  for (const [word, meaning] of TWO) {
    await expect(page.getByText(meaning, { exact: true })).toBeVisible()
    await page.getByRole('group', { name: 'Các đáp án' }).getByRole('button', { name: new RegExp(word) }).click()
  }

  // Recall: settings are enabled.
  await expect(page.getByRole('button', { name: 'Hiện đáp án' })).toBeVisible()
  await expectMenu(all, 'enabled')
  for (let card = 0; card < TWO.length; card += 1) {
    await page.getByRole('button', { name: 'Hiện đáp án' }).click()
    await page.getByRole('button', { name: 'Nhớ được' }).click()
  }

  // Fill: settings are enabled.
  await expect(page.getByRole('textbox', { name: 'Câu trả lời của bạn' })).toBeVisible()
  await expectMenu(all, 'enabled')
})

test('"Ẩn từ" hides the card on show and its toast takes it back', async ({ page }) => {
  await installSpeech(page)
  await startReview(page, TWO)
  const hidden = () => localRows(page, 'SELECT count(*) AS n FROM card_progress WHERE is_excluded = 1')
  expect(await hidden()).toEqual([{ n: 0 }])

  await openGameMenu(page)
  await deckMenuItem(page, 'Ẩn từ').click()
  await expect.poll(hidden).toEqual([{ n: 1 }])
  const toast = page.getByRole('dialog', { name: 'Đã ẩn từ khỏi ôn tập' })
  await expect(toast).toBeVisible()
  // The card stays in the session (AC-F3).
  expect(await shownLabel(page)).toBe('Thẻ 1 / 2')

  await toast.getByRole('button', { name: 'Hoàn tác' }).click()
  await expect.poll(hidden).toEqual([{ n: 0 }])
})

/** Plays Review, Match and Guess of a two-card session with a 3 second Recall clock, and stops at Recall. */
async function startRecallWithShortClock(page: Page) {
  await installSpeech(page)
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await localSql(
    page,
    "INSERT INTO user_preferences (id, owner_id, key, value, created_at, updated_at) VALUES ('pref-recall', '00000000-0000-4000-8000-000000000001', 'game.recall.timer_seconds', '3', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')",
  )
  await createDeckWithCards(page, 'Nature', TWO.map(([word, meaning]) => [word, meaning] as [string, string]))
  await deckStudyButton(page).click()
  await expect(reviewPager(page)).toBeVisible()
  for (let card = 0; card < TWO.length; card += 1) await nextReviewCard(page)
  for (const [word, meaning] of TWO) {
    await page.getByRole('list', { name: 'Từ cần ghép' }).getByRole('button', { name: word }).click()
    await page.getByRole('list', { name: 'Nghĩa', exact: true }).getByRole('button', { name: meaning }).click()
  }
  for (const [word, meaning] of TWO) {
    await expect(page.getByText(meaning, { exact: true })).toBeVisible()
    await page.getByRole('group', { name: 'Các đáp án' }).getByRole('button', { name: new RegExp(word) }).click()
  }
  await expect(page.getByRole('button', { name: 'Hiện đáp án' })).toBeVisible()
}

test('Recall runs out of time on its own clock (the control of the next test)', async ({ page }) => {
  test.slow()
  await startRecallWithShortClock(page)
  // No dialog: after longer than the 3 second clock the card has counted as wrong and the next one is asked.
  await expect(page.getByText(TWO[0]![1], { exact: true })).toBeVisible()
  await expect(page.getByText(TWO[0]![1], { exact: true })).toBeHidden({ timeout: 8000 })
  await expect(page.getByText(TWO[1]![1], { exact: true })).toBeVisible()
})

test('Recall stops its clock while the game settings are open', async ({ page }) => {
  test.slow()
  await startRecallWithShortClock(page)
  const reveal = page.getByRole('button', { name: 'Hiện đáp án' })
  await openGameMenu(page)
  await deckMenuItem(page, 'Cài đặt game').click()
  const dialog = page.getByRole('dialog', { name: 'Cài đặt game' })
  await expect(dialog).toBeVisible()
  // Twice the clock: the card is still waiting for an answer when the dialog closes (AC-F5), unlike the control above.
  await page.waitForTimeout(6000)
  await dialog.getByRole('button', { name: 'Huỷ' }).click()
  await expect(dialog).toBeHidden()
  await expect(reveal).toBeVisible()
  await expect(page.getByText(TWO[0]![1], { exact: true })).toBeVisible()
})

// The mouse wheel turns the page on the web (AC-R19, BUSINESS_RULES §3.1): one page per gesture, however long its inertia.
// `page.mouse.wheel` works in the phone project too.

/** A wheel gesture over the pager: `events` wheel events of `deltaY / events` CSS pixels each, `gapMs` apart; `where` is the share of the pager's height under the pointer. */
async function wheelReview(page: Page, deltaY: number, { events = 1, gapMs = 20, where = 0.25 }: { events?: number; gapMs?: number; where?: number } = {}) {
  const box = await reviewPager(page).boundingBox()
  if (box === null) throw new Error('Review pager is not visible')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * where)
  // The phone project scales a wheel by its pixel ratio (120 sent reaches the page as 46 px): ask for CSS pixels.
  const ratio = await page.evaluate(() => window.devicePixelRatio)
  for (let index = 0; index < events; index += 1) {
    await page.mouse.wheel(0, (deltaY / events) * ratio)
    if (index < events - 1) await page.waitForTimeout(gapMs)
  }
}

test('the wheel turns one page down and one page up', async ({ page }) => {
  test.slow()
  await startReview(page, CARDS)
  await wheelReview(page, 120)
  await expect.poll(() => shownLabel(page)).toBe('Thẻ 2 / 3')
  await expect.poll(() => counted(page)).toEqual([{ cards: 1, games: 1 }])
  // The gesture's cool-down (inertia is swallowed for 0.6 s) and the slide are over before the next one.
  await page.waitForTimeout(900)
  await wheelReview(page, -120)
  await expect.poll(() => shownLabel(page)).toBe('Thẻ 1 / 3')
  await expect.poll(() => counted(page)).toEqual([{ cards: 2, games: 1 }])
})

test('a strong wheel gesture with inertia turns only one page', async ({ page }) => {
  test.slow()
  await startReview(page, CARDS)
  // Twenty events of 40 px over about 0.6 s: the sum is ten times the distance of a turn.
  await wheelReview(page, 800, { events: 20, gapMs: 30 })
  await page.waitForTimeout(1500)
  expect(await shownLabel(page)).toBe('Thẻ 2 / 3')
  expect(await counted(page)).toEqual([{ cards: 1, games: 1 }])
})

test('a wheel over a long meaning that still scrolls scrolls the meaning, not the page', async ({ page }) => {
  test.slow()
  const long = Array.from({ length: 120 }, (_, index) => `ý số ${index + 1} của nghĩa rất dài`).join(', ')
  await startReview(page, [['harvest', long], ['meadow', 'đồng cỏ']])
  const scrollTopOfMeaning = () =>
    page.evaluate(() => {
      const shown = document.querySelector('[aria-roledescription="trang thẻ"]:not([inert])')
      const scroller = [...(shown?.querySelectorAll('*') ?? [])].find((element) => element.scrollHeight > element.clientHeight && /auto|scroll/.test(getComputedStyle(element).overflowY))
      return scroller === undefined ? -1 : scroller.scrollTop
    })
  expect(await scrollTopOfMeaning(), 'the long meaning is a scroll area').toBe(0)
  await wheelReview(page, 160, { where: 0.75 })
  await expect.poll(scrollTopOfMeaning).toBeGreaterThan(0)
  await page.waitForTimeout(800)
  expect(await shownLabel(page)).toBe('Thẻ 1 / 2')
  expect(await counted(page)).toEqual([{ cards: 0, games: 0 }])
})

test('a wheel down on the last card reaches the end page, moves to Match and counts every card', async ({ page }) => {
  test.slow()
  await startReview(page, TWO)
  await wheelReview(page, 120)
  await expect.poll(() => shownLabel(page)).toBe('Thẻ 2 / 2')
  await page.waitForTimeout(900)
  await wheelReview(page, 120)
  await expect(page.getByRole('list', { name: 'Từ cần ghép' })).toBeVisible()
  await expect.poll(() => counted(page)).toEqual([{ cards: 2, games: 1 }])
  await expect.poll(() => learning(page)).toEqual([{ n: 2 }])
})
