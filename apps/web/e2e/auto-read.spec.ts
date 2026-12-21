import { currentReviewPage, nextReviewCard } from './support.js'
import { expect, test, type Page } from '@playwright/test'

import { createDeckWithCards, installSpeech, openSignedIn, seedCatalogue, deckStudyButton } from './support.js'

// Auto-read (BUSINESS_RULES §3, "Đọc to từ vựng"): only the vocabulary is ever read, at the moment the learner has
// answered or the word is revealed, never the meaning and never before the learner answers.

const CARDS = [
  ['harvest', 'mùa gặt'],
  ['meadow', 'đồng cỏ'],
] as const

const spoken = (page: Page) => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken)
const expectSpoken = (page: Page, words: string[]) => expect.poll(() => spoken(page)).toEqual(words)
// Give a wrong or unexpected utterance time to show up before asserting nothing was read.
const settle = (page: Page) => page.waitForTimeout(300)

async function startAutoReadSession(page: Page) {
  await installSpeech(page)
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Nature', [...CARDS.map(([word, meaning]) => [word, meaning] as [string, string])])
  const deckUrl = page.url()
  await page.goto('/settings/audio')
  const toggle = page.getByRole('switch', { name: 'Tự đọc từ vựng', exact: true })
  // Reading aloud is on by default (parity §12.5).
  await expect(toggle).toBeChecked()
  await page.goto(deckUrl)
  await deckStudyButton(page).click()
  // The deck page shows the word too (preview, list): wait until the session's page has replaced it.
  await expect(page.getByRole('button', { name: 'Thoát phiên học' })).toBeVisible()
}

test('Review always shows meanings and automatically reads only vocabulary on each card', async ({ page }, testInfo) => {
  await installSpeech(page)
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Nature', [['harvest', 'mùa gặt'], ['meadow', 'đồng cỏ']])
  const deckUrl = page.url()
  await page.goto('/settings/audio')
  const toggle = page.getByRole('switch', { name: 'Tự đọc từ vựng', exact: true })
  await expect(toggle).toBeChecked()
  await page.screenshot({ path: testInfo.outputPath('speech-settings.png') })
  await page.goto(deckUrl)
  await deckStudyButton(page).click()
  // The deck page shows the word too (preview, list): wait until the session's page has replaced it.
  await expect(page.getByRole('button', { name: 'Thoát phiên học' })).toBeVisible()
  await expect(page.getByText('mùa gặt', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Lật thẻ' })).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken)).toEqual(['harvest'])
  await page.screenshot({ path: testInfo.outputPath('review.png') })
  await nextReviewCard(page)
  await expect(page.getByText('đồng cỏ', { exact: true })).toBeVisible()
  await expect.poll(() => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken)).toEqual(['harvest', 'meadow'])
})

test('Games read only the vocabulary, after the learner answers or the word is revealed', async ({ page }) => {
  test.slow()
  await startAutoReadSession(page)

  // Review: each card is read on entry.
  await expectSpoken(page, ['harvest'])
  await nextReviewCard(page)
  await expectSpoken(page, ['harvest', 'meadow'])
  await nextReviewCard(page)

  // Match: a wrong pair is not read; a right pair reads its vocabulary.
  const words = page.getByRole('list', { name: 'Từ cần ghép' })
  const meanings = page.getByRole('list', { name: 'Nghĩa', exact: true })
  await expect(words).toBeVisible()
  await words.getByRole('button', { name: 'harvest' }).click()
  await meanings.getByRole('button', { name: 'đồng cỏ' }).click()
  await settle(page)
  await expectSpoken(page, ['harvest', 'meadow'])
  await words.getByRole('button', { name: 'harvest' }).click()
  await meanings.getByRole('button', { name: 'mùa gặt' }).click()
  await expectSpoken(page, ['harvest', 'meadow', 'harvest'])
  await words.getByRole('button', { name: 'meadow' }).click()
  await meanings.getByRole('button', { name: 'đồng cỏ' }).click()
  await expectSpoken(page, ['harvest', 'meadow', 'harvest', 'meadow'])

  // Guess: asks the meaning, nothing is read on entry or after a wrong choice, the word is read after a right one.
  const options = page.getByRole('group', { name: 'Các đáp án' })
  await expect(page.getByText('mùa gặt', { exact: true })).toBeVisible()
  await settle(page)
  await expectSpoken(page, ['harvest', 'meadow', 'harvest', 'meadow'])
  await options.getByRole('button', { name: /meadow/ }).click()
  await settle(page)
  await expectSpoken(page, ['harvest', 'meadow', 'harvest', 'meadow'])
  await expect(page.getByText('đồng cỏ', { exact: true })).toBeVisible()
  await options.getByRole('button', { name: /meadow/ }).click()
  await expectSpoken(page, ['harvest', 'meadow', 'harvest', 'meadow', 'meadow'])
  // The wrong card comes back once the first pass is over.
  await expect(page.getByText('mùa gặt', { exact: true })).toBeVisible()
  await options.getByRole('button', { name: /harvest/ }).click()
  await expectSpoken(page, ['harvest', 'meadow', 'harvest', 'meadow', 'meadow', 'harvest'])

  // Recall: nothing on entry; revealing reads the word once.
  const before = (await spoken(page)).length
  await expect(page.getByText('mùa gặt', { exact: true })).toBeVisible()
  await settle(page)
  expect(await spoken(page)).toHaveLength(before)
  await page.getByRole('button', { name: 'Hiện đáp án' }).click()
  await expect.poll(async () => (await spoken(page)).slice(before)).toEqual(['harvest'])
  await page.getByRole('button', { name: 'Nhớ được' }).click()
  await expect(page.getByText('đồng cỏ', { exact: true })).toBeVisible()
  await settle(page)
  expect(await spoken(page)).toHaveLength(before + 1)
  await page.getByRole('button', { name: 'Hiện đáp án' }).click()
  await expect.poll(async () => (await spoken(page)).slice(before)).toEqual(['harvest', 'meadow'])
  await page.getByRole('button', { name: 'Nhớ được' }).click()

  // Fill: nothing on entry; a wrong answer reads the word, "Tôi đúng" reads nothing more.
  const input = page.getByRole('textbox', { name: 'Câu trả lời của bạn' })
  const beforeFill = (await spoken(page)).length
  await expect(page.getByText('mùa gặt', { exact: true })).toBeVisible()
  await settle(page)
  expect(await spoken(page)).toHaveLength(beforeFill)
  await input.fill('xyz')
  await page.getByRole('button', { name: 'Kiểm tra' }).click()
  await expect.poll(async () => (await spoken(page)).slice(beforeFill)).toEqual(['harvest'])
  await page.getByRole('button', { name: 'Tôi đúng' }).click()
  await expect(page.getByText('đồng cỏ', { exact: true })).toBeVisible()
  await settle(page)
  expect((await spoken(page)).slice(beforeFill)).toEqual(['harvest'])
  // "Show answer" reads the word; after "Try again" a correct answer reads it again.
  await page.getByRole('button', { name: 'Hiện đáp án' }).click()
  await expect.poll(async () => (await spoken(page)).slice(beforeFill)).toEqual(['harvest', 'meadow'])
  await page.getByRole('button', { name: 'Thử lại' }).click()
  await input.fill('meadow')
  await page.getByRole('button', { name: 'Kiểm tra' }).click()
  await expect.poll(async () => (await spoken(page)).slice(beforeFill)).toEqual(['harvest', 'meadow', 'meadow'])
  await expect(page.getByRole('heading', { name: 'Đã học hết thẻ mới' })).toBeVisible()

  // The meanings are never read, in any game.
  const all = await spoken(page)
  for (const [, meaning] of CARDS) expect(all).not.toContain(meaning)
})

const PROBLEM = 'Không đọc được Tiếng Anh'

// AC-S1: a device with no voice (a headless browser has none, and no stub here) is skipped silently: no dialog, no speaker
// button, and the games go on.
test('a device with no voice for the language reads nothing, says nothing and shows no speaker button', async ({ page }) => {
  test.slow()
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Nature', [['harvest', 'mùa gặt'], ['meadow', 'đồng cỏ']])
  await deckStudyButton(page).click()
  await expect(page.getByRole('button', { name: 'Thoát phiên học' })).toBeVisible()
  await expect(currentReviewPage(page).getByText('harvest', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Đọc to/ })).toHaveCount(0)
  for (let card = 0; card < CARDS.length; card += 1) await nextReviewCard(page)

  const words = page.getByRole('list', { name: 'Từ cần ghép' })
  const meanings = page.getByRole('list', { name: 'Nghĩa', exact: true })
  await expect(words).toBeVisible()
  for (const [word, meaning] of CARDS) {
    await words.getByRole('button', { name: word }).click()
    await meanings.getByRole('button', { name: meaning }).click()
  }
  // Guess goes on after a right answer even though nothing could be read.
  for (const [word, meaning] of CARDS) {
    await expect(page.getByText(meaning, { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: /^Đọc to/ })).toHaveCount(0)
    await page.getByRole('group', { name: 'Các đáp án' }).getByRole('button', { name: new RegExp(word) }).click()
  }
  await expect(page.getByRole('button', { name: 'Hiện đáp án' })).toBeVisible()
  await expect(page.getByRole('dialog', { name: PROBLEM })).toHaveCount(0)
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
})

// AC-S4: a voice that exists but fails opens the error dialog once for that language, over several cards.
test('a voice that fails opens the error dialog once for the language, and the game goes on', async ({ page }) => {
  test.slow()
  await installSpeech(page, { fail: true })
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)
  await createDeckWithCards(page, 'Nature', [['harvest', 'mùa gặt'], ['meadow', 'đồng cỏ']])
  await deckStudyButton(page).click()

  // The dialog is modal and opens with the first card read: wait for it, close it, and only then look at the game behind it.
  const problem = page.getByRole('dialog', { name: PROBLEM })
  await expect(problem).toBeVisible()
  await problem.getByRole('button', { name: 'Đóng' }).click()
  await expect(problem).toBeHidden()
  await expect(page.getByRole('button', { name: 'Thoát phiên học' })).toBeVisible()

  // The second card is read (and fails) too: no second dialog.
  await nextReviewCard(page)
  await expect.poll(() => spoken(page)).toEqual(['harvest', 'meadow'])
  await page.waitForTimeout(800)
  await expect(problem).toHaveCount(0)
  await nextReviewCard(page)
  await expect(page.getByRole('list', { name: 'Từ cần ghép' })).toBeVisible()
  await expect(problem).toHaveCount(0)
})
