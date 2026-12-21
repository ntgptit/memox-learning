import { nextReviewCard, chooseDeckCreate, openDeckFromList } from './support.js'
import { expect, test, type Page } from '@playwright/test'

import { localRows, localSql, openSignedIn, seedCatalogue } from './support.js'

// The MVP loop on the production build, offline: create a deck and two cards,
// learn them through the five games (leaving and resuming halfway, reloading the
// tab in the middle of an answer), then review them once they are due. The reference data the first sync would bring is seeded
// through the e2e-only hook; everything else goes through the screens.

const CARDS = [
  ['harvest', 'mùa gặt'],
  ['meadow', 'đồng cỏ'],
] as const

async function question(page: Page, word: string) {
  await expect(page.getByText(word, { exact: true })).toBeVisible()
}

test('create a deck, learn its cards, resume, review them, then find one', async ({ page }) => {
  test.slow()
  await openSignedIn(page, '/decks')
  await seedCatalogue(page)

  // Create the deck.
  await page.getByRole('button', { name: 'Tạo bộ thẻ' }).click()
  await page.getByRole('textbox', { name: 'Mặt trước · từ vựng Tên bộ thẻ' }).fill('Nature')
  await page.getByRole('combobox', { name: 'Mặt trước · từ vựng Ngôn ngữ' }).click()
  await page.getByRole('option', { name: 'English' }).click()
  await page.getByRole('combobox', { name: 'Mặt sau · nghĩa Ngôn ngữ' }).click()
  await page.getByRole('option', { name: 'Vietnamese' }).click()
  await page.getByRole('button', { name: 'Tạo bộ thẻ' }).click()
  await expect(page).toHaveURL(/\/decks$/)
  await openDeckFromList(page, 'Nature')

  // Add two cards back to back with the keyboard.
  await chooseDeckCreate(page, 'Thêm thẻ')
  const firstSide = page.getByRole('group', { name: 'Mặt trước · English' }).getByRole('textbox', { name: /Nội dung/ })
  for (const [word, meaning] of CARDS) {
    await expect(firstSide).toBeFocused()
    await page.keyboard.type(word)
    await page.keyboard.press('Tab')
    await page.keyboard.type(meaning)
    await page.keyboard.press('Enter')
  }
  await expect(page.getByRole('status').filter({ hasText: 'Đã thêm 2 thẻ' })).toBeVisible()
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await expect(page.getByRole('list', { name: 'Thẻ trong bộ' }).getByRole('listitem')).toHaveCount(2)

  // Learn: Review both cards, then leave in the middle of Match.
  await page.getByRole('button', { name: 'Bắt đầu học · 2' }).click()
  // The deck page shows the word too (preview, list): wait until the session's page has replaced it.
  await expect(page.getByRole('button', { name: 'Thoát phiên học' })).toBeVisible()
  for (const [word] of CARDS) {
    await question(page, word)
    await nextReviewCard(page)
  }
  await expect(page.getByRole('list', { name: 'Từ cần ghép' })).toBeVisible()
  await page.getByRole('button', { name: 'Thoát phiên học' }).click()
  await expect(page.getByRole('list', { name: 'Thẻ trong bộ' })).toBeVisible()

  // Resume from the deck page: the summary's button is "Tiếp tục" while a session is open.
  await page.getByRole('region', { name: 'Việc cần làm của bộ' }).getByRole('button', { name: 'Tiếp tục' }).click()
  const dialog = page.getByRole('alertdialog', { name: 'Tiếp tục phiên học?' })
  await expect(dialog).toContainText('Nature')
  await dialog.getByRole('button', { name: 'Tiếp tục' }).click()

  // Match, Guess, Recall, Fill.
  for (const [word, meaning] of CARDS) {
    await page.getByRole('list', { name: 'Từ cần ghép' }).getByRole('button', { name: word }).click()
    await page.getByRole('list', { name: 'Nghĩa' }).getByRole('button', { name: meaning }).click()
  }
  // Guess asks the meaning and offers the vocabulary words as choices (BUSINESS_RULES §3.3).
  for (const [word, meaning] of CARDS) {
    await question(page, meaning)
    await page.getByRole('group', { name: 'Các đáp án' }).getByRole('button', { name: new RegExp(word) }).click()
  }
  // Recall shows the meaning and hides the word until it is revealed (§3.4).
  for (const [, meaning] of CARDS) {
    await question(page, meaning)
    await page.getByRole('button', { name: 'Hiện đáp án' }).click()
    await page.getByRole('button', { name: 'Nhớ được' }).click()
  }
  // Fill shows the meaning (back side) and asks for the vocabulary word (front side), BR-TYPE-008.
  // Type half the word, then the tab goes away (reload). The typed text is
  // saved with the snapshot after a short pause and comes back with the card.
  const input = page.getByRole('textbox', { name: 'Câu trả lời của bạn' })
  await question(page, CARDS[0][1])
  await expect(page.getByText(CARDS[0][0], { exact: true })).toHaveCount(0)
  await input.fill('har')
  await expect
    .poll(async () => localRows(page, "SELECT json_extract(state, '$.pending.answer') AS answer FROM study_sessions WHERE status = 'active'"))
    .toEqual([{ answer: 'har' }])
  await page.reload()
  await question(page, CARDS[0][1])
  await expect(input).toHaveValue('har')
  for (const [word, meaning] of CARDS) {
    await question(page, meaning)
    await input.fill(word)
    await input.press('Enter')
  }
  await expect(page.getByRole('heading', { name: 'Đã học hết thẻ mới' })).toBeVisible()

  // Both cards are in Box 1 now. Two days later they are due.
  await localSql(page, 'UPDATE card_progress SET last_answered_at = ?', [new Date(Date.now() - 2 * 86_400_000).toISOString()])
  // Study screens take the whole phone screen: leave to the deck page to reach the navigation.
  await page.getByRole('button', { name: 'Xong' }).click()
  // Home (BUSINESS_RULES §6f): the next card offers the due cards of the only deck that has them.
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true').getByRole('link', { name: 'Trang chủ' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Trang chủ' })).toBeVisible()
  await page.getByRole('region', { name: /^Đến hạn ôn 2 thẻ/ }).getByRole('link', { name: 'Ôn tập ngay' }).click()
  await page.getByRole('button', { name: /^Nhớ lại/ }).click()

  await question(page, CARDS[0][1])
  await page.getByRole('button', { name: 'Hiện đáp án' }).click()
  await page.getByRole('button', { name: 'Nhớ được' }).click()
  await question(page, CARDS[1][1])
  await page.getByRole('button', { name: 'Hiện đáp án' }).click()
  await page.getByRole('button', { name: 'Đã quên' }).click()
  await expect(page.getByRole('heading', { name: 'Đã ôn xong' })).toBeVisible()
  await expect(page.getByRole('definition')).toHaveText(['1', '1'])

  // Today's statistics hold the learn answers, both review answers and the time on the study screens.
  await expect
    .poll(() => localRows(page, 'SELECT right_count > 0 AS learned, right_repeat_count, wrong_repeat_count, learning_ms > 0 AS timed FROM study_day_pair_stats'))
    .toEqual([{ learned: 1, right_repeat_count: 1, wrong_repeat_count: 1, timed: 1 }])
  await page.getByRole('button', { name: 'Xong' }).click()
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true').getByRole('link', { name: 'Thống kê' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Thống kê' })).toBeVisible()
  await expect(page.getByRole('figure', { name: 'Câu trả lời theo ngày' })).toBeVisible()

  // Find a card from any deck, typed without accents, and open it.
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true').getByRole('link', { name: 'Bộ thẻ' }).click()
  await page.getByRole('button', { name: 'Tìm thẻ' }).click()
  // The deck list's search button opens the search page; typing shows the results across every deck.
  await page.getByRole('textbox', { name: 'Tìm trong mọi bộ thẻ' }).fill('dong co')
  await page.getByRole('textbox', { name: 'Tìm trong mọi bộ thẻ' }).press('Enter')
  await expect(page).toHaveURL(/\/search\?q=dong/)
  await page.getByRole('list', { name: 'Kết quả tìm kiếm' }).getByRole('button', { name: /meadow/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sửa thẻ' })).toBeVisible()
})
