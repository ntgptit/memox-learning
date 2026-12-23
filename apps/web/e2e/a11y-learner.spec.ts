import { expect, test } from '@playwright/test'

import { deliverExamContent, EXAM, mockExamMedia, seedExamDevice } from './exam-fixture.js'
import { chooseMenuItem, createDeckWithCards, describeEachColorScheme, expectNoViolations, localSql, mockCuratedLibrary, nextReviewCard, openSignedIn, seedCatalogue } from './support.js'

// WBS 6.6: automated WCAG 2.1 AA checks (axe), light and dark. Axe finds what can be found mechanically;
// keyboard and screen-reader flows are covered by the other specs and need a manual pass before release.
// The learner's study flow (deck page, every game, review, stats, settings, search), the curated library and the exam area.

describeEachColorScheme(() => {
  test('signed-in screens', async ({ page }) => {
    // One test walks every screen of its area and runs axe on each, so it sits near the default 30 s; slow() gives it 90 s.
    test.slow()
    await openSignedIn(page, '/decks')
    await seedCatalogue(page)
    await createDeckWithCards(page, 'Nature', [['harvest', 'mùa gặt']])
    await expectNoViolations(page, 'deck detail')

    // Each game of a New Learning session, then its end screen.
    await page.getByRole('button', { name: 'Bắt đầu học · 1' }).click()
    // The deck page shows the word too (preview, list): wait until the session's page has replaced it.
    await expect(page.getByRole('button', { name: 'Thoát phiên học' })).toBeVisible()
    await expect(page.getByText('harvest', { exact: true })).toBeVisible()
    await expectNoViolations(page, 'learn: review')
    await nextReviewCard(page)
    await expect(page.getByRole('list', { name: 'Từ cần ghép' })).toBeVisible()
    await expectNoViolations(page, 'learn: match')
    await page.getByRole('list', { name: 'Từ cần ghép' }).getByRole('button', { name: 'harvest' }).click()
    await page.getByRole('list', { name: 'Nghĩa' }).getByRole('button', { name: 'mùa gặt' }).click()
    await expect(page.getByRole('group', { name: 'Các đáp án' })).toBeVisible()
    await expectNoViolations(page, 'learn: guess')
    await page.getByRole('group', { name: 'Các đáp án' }).getByRole('button', { name: /harvest/ }).click()
    await page.getByRole('button', { name: 'Hiện đáp án' }).click()
    await expectNoViolations(page, 'learn: recall')
    await page.getByRole('button', { name: 'Nhớ được' }).click()
    const answer = page.getByRole('textbox', { name: 'Câu trả lời của bạn' })
    await expect(answer).toBeVisible()
    await expectNoViolations(page, 'learn: fill')
    await answer.fill('harvest')
    await answer.press('Enter')
    await expect(page.getByRole('heading', { name: 'Đã học hết thẻ mới' })).toBeVisible()
    await expectNoViolations(page, 'learn: done')

    // Review, once the card is due.
    await localSql(page, 'UPDATE card_progress SET last_answered_at = ?', [new Date(Date.now() - 2 * 86_400_000).toISOString()])
    await page.goto('/study/today')
    await page.getByRole('list', { name: 'Bộ thẻ hôm nay' }).getByRole('button', { name: /^Ôn tập — / }).click()
    await expectNoViolations(page, 'review: game picker')
    await page.getByRole('button', { name: /^Nhớ lại/ }).click()
    await page.getByRole('button', { name: 'Hiện đáp án' }).click()
    await expectNoViolations(page, 'review')

    // The stats screen now has a day with answers (tiles and charts).
    for (const path of ['/decks', '/decks/new', '/study', '/study/today', '/study/streak', '/stats', '/settings', '/search?q=harv']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expectNoViolations(page, path)
    }
  })

  test('study session dialogs: open in another tab, continued on another device', async ({ page }) => {
    test.slow()
    await openSignedIn(page, '/decks')
    await seedCatalogue(page)
    await createDeckWithCards(page, 'Nature', [['harvest', 'mùa gặt']])
    await page.getByRole('button', { name: 'Bắt đầu học · 1' }).click()
    await expect(page.getByRole('button', { name: 'Thoát phiên học' })).toBeVisible()
    await expect(page.getByLabel('Xem lại thẻ', { exact: true })).toBeVisible()
    const url = page.url()

    // The same session in a second tab: it asks first.
    const second = await page.context().newPage()
    await openSignedIn(second, '/decks')
    await second.goto(url)
    const busy = second.getByRole('alertdialog', { name: 'Phiên học này đang mở ở tab khác' })
    await expect(busy).toBeVisible()
    await expectNoViolations(second, 'study: open in another tab')
    await busy.getByRole('button', { name: 'Quay lại' }).click()
    await second.close()

    // A save from another device arrives.
    await localSql(page, 'UPDATE study_sessions SET revision = revision + 3, updated_at = ?', [new Date().toISOString()])
    const foreign = page.getByRole('alertdialog', { name: 'Phiên học này vừa được học tiếp trên thiết bị khác' })
    await expect(foreign).toBeVisible()
    await expectNoViolations(page, 'study: continued on another device')
  })

  test('curated library and preview', async ({ page }) => {
    await openSignedIn(page, '/decks')
    await mockCuratedLibrary(page)
    await page.getByRole('button', { name: 'Bộ thẻ mẫu' }).click()
    await expect(page.getByRole('list', { name: 'Bộ thẻ mẫu' })).toBeVisible()
    await expectNoViolations(page, 'curated library')
    await page.getByRole('link', { name: /Greetings/ }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Greetings' })).toBeVisible()
    await expectNoViolations(page, 'curated preview')
  })

  test('exam area: hub, exam page, download and start dialogs, a practice attempt, its result and review', async ({ page }) => {
    test.slow()
    await openSignedIn(page, '/exams', { mocks: mockExamMedia })
    // The catalogue is on the device; the exam's content is not yet (docs/architecture/offline-sync.md D7).
    await seedExamDevice(page, { downloaded: false })
    await expect(page.getByRole('region', { name: 'Chọn loại đề' }).getByRole('link', { name: /TOPIK I/ })).toBeVisible()
    await expectNoViolations(page, 'exam hub')
    await page.goto(`/exams/${EXAM}`)
    await expect(page.getByText('Bạn chưa làm đề này')).toBeVisible()
    await page.getByRole('button', { name: 'Làm bài' }).click()
    await expect(page.getByRole('dialog', { name: 'Tải đề về máy?' })).toBeVisible()
    await expectNoViolations(page, 'exam download dialog')
    await page.keyboard.press('Escape')
    await deliverExamContent(page)
    await expect(page.getByText(/^Đã tải về máy/)).toBeVisible()
    await expectNoViolations(page, 'exam page, not attempted')
    await page.getByRole('button', { name: 'Làm bài' }).click()
    const start = page.getByRole('dialog', { name: 'Làm bài' })
    await expect(start).toBeVisible()
    await expectNoViolations(page, 'exam start dialog')
    await start.getByRole('button', { name: 'Bắt đầu' }).click()
    await expect(page.getByRole('button', { name: 'Kiểm tra' })).toBeVisible()
    await expectNoViolations(page, 'exam attempt: unanswered')
    await page.getByRole('radio', { name: /상자를 반품하기/ }).click()
    await page.getByRole('button', { name: 'Kiểm tra' }).click()
    await expect(page.getByRole('region', { name: 'Kết quả câu này' })).toBeVisible()
    await expectNoViolations(page, 'exam attempt: checked')
    // The number strip in the header is the question list (exam-attempt DECISION, option A): a tap on a number jumps there.
    const strip = page.getByRole('list', { name: 'Danh sách câu hỏi' })
    await expect(strip.getByRole('button', { name: 'Câu 1, sai' })).toBeVisible()
    await expectNoViolations(page, 'exam question list')
    await page.getByRole('button', { name: 'Câu tiếp' }).click()
    await chooseMenuItem(page, 'Thao tác', 'Nộp bài')
    await page.getByRole('alertdialog', { name: 'Nộp bài?' }).getByRole('button', { name: 'Nộp bài' }).click()
    await expect(page.getByRole('region', { name: 'Tóm tắt kết quả' })).toBeVisible()
    await expectNoViolations(page, 'exam result')
    await page.getByRole('link', { name: 'Xem lại bài làm' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Xem lại' })).toBeVisible()
    await expectNoViolations(page, 'exam review')
    await page.goto(`/exams/${EXAM}`)
    await expect(page.getByRole('list', { name: 'Lượt gần đây' })).toBeVisible()
    await expectNoViolations(page, 'exam page, attempted')
    await page.goto('/exams/history')
    await expect(page.getByRole('heading', { level: 1, name: 'Lịch sử thi' })).toBeVisible()
    await expectNoViolations(page, 'exam history')
  })
})
