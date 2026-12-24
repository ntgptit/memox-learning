import { expect, test, type Page } from '@playwright/test'

import { deliverExamContent, EXAM, mockExamBackend, mockExamMedia, seedExamDevice, type ExamBackend } from './exam-fixture.js'
import { chooseMenuItem, localRows, mockExamBuilder, openSignedIn, runInFirstProjectOnly } from './support.js'

// The learner's exam area (docs/product/features/topik-exam-client.md): hub → exams of a format → one exam → an attempt → its result and
// review. It runs on the device (docs/architecture/offline-sync.md step 4): exam-fixture.ts puts the catalogue and the exam's content into
// the local database as the sync would, and the app grades there. The backend is cut (support.ts); only a staff trial goes
// through the exam RPCs, which exam-fixture.ts answers from memory.

const fitsWidth = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

/** Every exam RPC the page calls: a learner calls none (D6). */
function examRpcCalls(page: Page): string[] {
  const calls: string[] = []
  page.on('request', (request) => {
    const name = /\/rest\/v1\/rpc\/(exam_[a-z_]+)/.exec(request.url())?.[1]
    if (name !== undefined) calls.push(name)
  })
  return calls
}

/** Opens `path` signed in, with the exam on the device (`downloaded: false`: only its catalogue entry, D7). */
async function openExams(page: Page, path: string, { downloaded = true }: { downloaded?: boolean } = {}): Promise<string[]> {
  const calls = examRpcCalls(page)
  await openSignedIn(page, path, { mocks: mockExamMedia })
  await seedExamDevice(page, { downloaded })
  return calls
}

const rows = <T>(page: Page, sql: string) => localRows(page, sql) as Promise<T[]>

// The home page's module tiles: its two groups, "Học hôm nay" and "Khám phá" (the latter in two lists).
const homeTiles = (page: Page) => page.getByRole('list', { name: 'Học hôm nay' }).or(page.getByRole('list', { name: 'Khám phá' }))

test('with no exam open and nothing taken, the home page has no exam tiles and the hub says there is no exam', async ({ page }) => {
  // Nothing in the catalogue on the device.
  await openSignedIn(page, '/study', { mocks: mockExamMedia })
  await expect(homeTiles(page).getByRole('link', { name: /^Nhập thẻ/ })).toBeVisible()
  await expect(homeTiles(page).getByRole('link', { name: /^Đề thi/ })).toHaveCount(0)
  await expect(homeTiles(page).getByRole('link', { name: /^Lịch sử thi/ })).toHaveCount(0)
  await expect(page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true').getByRole('link')).toHaveCount(4)
  // An address of the area still opens, with its own empty state.
  await page.goto('/exams')
  await expect(page.getByText('Chưa có đề thi nào')).toBeVisible()
})

test('staff try a draft from the admin site: the learner screens, marked as a trial, and nothing of it reaches the learner side', async ({ page }) => {
  let backend: ExamBackend | undefined
  await openSignedIn(page, '/admin/exams/e1', {
    admin: true,
    mocks: async (mocked) => {
      await mockExamBuilder(mocked)
      backend = await mockExamBackend(mocked, { open: false })
    },
  })
  await chooseMenuItem(page, 'Quản lý đề', 'Thi thử')
  await expect(page).toHaveURL(/\/admin\/exams\/e1\/trials$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Thi thử đề' })).toBeVisible()
  await expect(page.getByText(/Thử bản đang soạn/)).toBeVisible()
  await expect(page.getByText('Bạn chưa thử đề này.')).toBeVisible()
  expect(await fitsWidth(page)).toBe(true)

  await page.getByRole('button', { name: 'Bắt đầu thi thử' }).click()
  const start = page.getByRole('dialog', { name: 'Làm bài' })
  await start.getByRole('radio', { name: /Thi thử/ }).click()
  await start.getByRole('button', { name: 'Bắt đầu' }).click()

  // The learner's attempt screen, full screen, under the admin site's address.
  await expect(page).toHaveURL(/\/admin\/exams\/e1\/trials\/[^/]+$/)
  await expect(page.getByText('Lượt thử · Thi thử · Cả đề')).toBeVisible()
  const viewport = page.viewportSize()
  if (viewport !== null && viewport.width < 768) await expect(page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true')).toHaveCount(0)
  await page.getByRole('radio', { name: /책을 소포로 보내기/ }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Đã lưu' })).toBeVisible()
  await chooseMenuItem(page, 'Thao tác', 'Nộp bài')
  await page.getByRole('alertdialog', { name: 'Nộp bài?' }).getByRole('button', { name: 'Nộp bài' }).click()

  await expect(page).toHaveURL(/\/admin\/exams\/e1\/trials\/[^/]+\/result$/)
  const summary = page.getByRole('region', { name: 'Tóm tắt kết quả' })
  await expect(summary).toContainText('Lượt thử · Thi thử · Cả đề')
  await expect(summary).toContainText('Không tính vào số liệu của người học')
  await page.getByRole('link', { name: 'Xem lại bài làm' }).click()
  await expect(page).toHaveURL(/\/admin\/exams\/e1\/trials\/[^/]+\/review/)
  // One step back at a time: a second tap on a button of the page being left (a loaded machine draws the next page late) goes back twice.
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await expect(page).toHaveURL(/\/admin\/exams\/e1\/trials\/[^/]+\/result$/)
  await expect(page.getByRole('region', { name: 'Tóm tắt kết quả' })).toBeVisible()
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await expect(page).toHaveURL(/\/admin\/exams\/e1\/trials$/)
  await expect(page.getByRole('list', { name: 'Các lượt thử của bạn' })).toContainText('Bản nháp')
  expect(backend?.attempts.map((attempt) => attempt.trial)).toEqual([true])

  // The learner side has nothing to show: no exam is open and the trial is not the learner's own.
  await page.goto('/study')
  await expect(homeTiles(page).getByRole('link', { name: /^Nhập thẻ/ })).toBeVisible()
  await expect(homeTiles(page).getByRole('link', { name: /^Lịch sử thi/ })).toHaveCount(0)
})

test('a learner practises a section: each question is checked on its own, then the result and the review', async ({ page }) => {
  const calls = await openExams(page, '/study')

  // The exam area is a tile of the home page (BUSINESS_RULES §6f), not a tab.
  await expect(page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true').getByRole('link')).toHaveCount(4)
  await homeTiles(page).getByRole('link', { name: /^Đề thi\s*1\s*đề đang mở/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Luyện thi' })).toBeVisible()
  const format = page.getByRole('region', { name: 'Chọn loại đề' }).getByRole('link', { name: /TOPIK I/ })
  await expect(format).toContainText('Cấp 1–2')
  await expect(format).toContainText(/Nghe.*Đọc/)
  expect(await fitsWidth(page)).toBe(true)

  await format.click()
  const exam = page.getByRole('list', { name: 'Đề thi' }).getByRole('link', { name: /Đề mô phỏng TOPIK I số 1/ })
  await expect(exam).toContainText(/Nghe:\s*2 câu · 10 phút/)
  await expect(exam).toContainText('Có lời giải')
  await exam.click()

  await expect(page.getByRole('heading', { level: 1, name: 'Đề mô phỏng TOPIK I số 1' })).toBeVisible()
  await expect(page.getByText('Bạn chưa làm đề này')).toBeVisible()
  expect(await fitsWidth(page)).toBe(true)
  await page.getByRole('button', { name: 'Làm bài' }).click()
  const start = page.getByRole('dialog', { name: 'Làm bài' })
  await expect(start.getByRole('radio', { name: /Luyện tập/ })).toBeChecked()
  await start.getByRole('button', { name: 'Bắt đầu' }).click()

  // The attempt fills a phone's screen (no bottom navigation); on every width its two buttons are inside the viewport.
  await expect(page.getByText('남자는 무엇을 하고 싶어 합니까?')).toBeVisible()
  // The paper's layout: the lead-in with its shared points, the <보기> with its right sample, the numbered question, four options a row.
  await expect(page.getByText(/다음을 듣고/).locator('xpath=ancestor-or-self::p[1]')).toContainText('(각 2점)')
  await expect(page.getByRole('group', { name: '< 보 기 >' })).toContainText('학교에 가요.')
  await expect(page.getByText('1. 남자는 무엇을 하고 싶어 합니까?')).toBeVisible()
  await expect(page.getByRole('radiogroup')).toHaveAttribute('data-columns', '4')
  const viewport = page.viewportSize()
  if (viewport !== null && viewport.width < 768) await expect(page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true')).toHaveCount(0)
  const check = page.getByRole('button', { name: 'Kiểm tra' })
  await expect(check).toBeDisabled()
  const box = await check.boundingBox()
  expect(box !== null && viewport !== null && box.y + box.height <= viewport.height).toBe(true)
  expect(await fitsWidth(page)).toBe(true)
  await expect(page.getByRole('button', { name: 'Phát âm thanh' })).toBeEnabled()

  // Nothing of the key is on the page before the question is checked.
  await expect(page.getByText('Người nam muốn gửi sách bằng bưu kiện.')).toHaveCount(0)
  await page.getByRole('radio', { name: /상자를 반품하기/ }).click()
  await check.click()
  await expect(page.getByRole('region', { name: 'Kết quả câu này' })).toContainText('Chưa đúng')
  await expect(page.getByText('Người nam muốn gửi sách bằng bưu kiện.')).toBeVisible()
  await expect(page.getByText('Đúng 0 · Sai 1')).toBeVisible()
  await expect(page.getByRole('radio', { name: /책을 소포로 보내기/ })).toContainText('Đáp án đúng')
  await page.getByText('Lời thoại').click()
  await expect(page.getByText(/이 책을 소포로 보내고 싶은데요/)).toBeVisible()

  // A bookmark and a note from the two buttons on the question's line.
  await page.getByRole('button', { name: 'Đánh dấu câu này' }).click()
  await expect(page.getByRole('button', { name: 'Bỏ đánh dấu' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Thêm ghi chú' }).click()
  const note = page.getByRole('dialog', { name: 'Ghi chú cho câu 1' })
  await note.getByRole('textbox', { name: 'Ghi chú' }).fill('nghe lại đoạn đầu')
  await note.getByRole('button', { name: 'Lưu' }).click()
  await expect(note).toBeHidden()
  await expect.poll(() => rows(page, "SELECT bookmarked, note FROM exam_question_marks WHERE question_ref = 'q1'")).toEqual([{ bookmarked: 1, note: 'nghe lại đoạn đầu' }])

  await page.getByRole('button', { name: 'Câu tiếp' }).click()
  await page.getByRole('radio', { name: /우체국/ }).click()
  await page.getByRole('button', { name: 'Kiểm tra' }).click()
  await expect(page.getByText('Đúng 1 · Sai 1')).toBeVisible()
  await page.getByRole('button', { name: 'Nộp bài' }).click()
  await page.getByRole('alertdialog', { name: 'Nộp bài?' }).getByRole('button', { name: 'Nộp bài' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Kết quả' })).toBeVisible()
  const summary = page.getByRole('region', { name: 'Tóm tắt kết quả' })
  await expect(summary).toContainText('2/4')
  await expect(summary).toContainText('Đúng 1/2')
  await expect(summary).not.toContainText('Cấp độ')
  await expect(page.getByRole('list', { name: 'Các câu hỏi' }).getByRole('link', { name: 'Xem lại câu 1, Sai' })).toBeVisible()
  expect(await fitsWidth(page)).toBe(true)
  await page.getByRole('button', { name: 'Sai 1' }).click()
  await page.getByRole('link', { name: 'Xem lại câu 1' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Xem lại' })).toBeVisible()
  await expect(page.getByText('Ghi chú của bạn:')).toBeVisible()
  await expect(page.getByRole('radio', { name: /상자를 반품하기/ })).toContainText('Bạn chọn')
  expect(await fitsWidth(page)).toBe(true)

  // The exam page now shows the attempt, the score of the scope and the marked question.
  await page.goto(`/exams/${EXAM}`)
  await expect(page.getByRole('list', { name: 'Lượt gần đây' })).toContainText('Luyện tập · Nghe')
  await expect(page.getByRole('list', { name: 'Đánh dấu và ghi chú' })).toContainText('nghe lại đoạn đầu')
  await expect(page.getByText('Câu khó nhất')).toBeVisible()
  expect(await fitsWidth(page)).toBe(true)

  // Graded on the device; the attempt, its answers, its result and the mark wait in the upload queue (D6).
  expect(calls).toEqual([])
  const queued = await rows<{ type: string }>(page, "SELECT DISTINCT json_extract(data, '$.type') AS type FROM ps_crud")
  expect(queued.map((row) => row.type)).toEqual(expect.arrayContaining(['exam_attempts', 'exam_attempt_answers', 'exam_results', 'exam_question_marks']))
})

test('a mock attempt runs on the clock, survives a reload, works offline, and gives a level only when the whole exam is graded', async ({ page, context }) => {
  const calls = await openExams(page, `/exams/${EXAM}`)
  await page.getByRole('button', { name: 'Làm bài' }).click()
  const start = page.getByRole('dialog', { name: 'Làm bài' })
  await start.getByRole('radio', { name: /Thi thử/ }).click()
  await expect(start).toContainText('Đồng hồ chạy ngay khi bắt đầu')
  await start.getByRole('button', { name: 'Bắt đầu' }).click()

  await expect(page.getByLabel(/^Còn 2[45]:\d\d$/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Kiểm tra' })).toHaveCount(0)
  await page.getByRole('radio', { name: /책을 소포로 보내기/ }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Đã lưu' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Kết quả câu này' })).toHaveCount(0)

  // Without a connection the answer is still saved: the attempt lives on the device (D1).
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Câu tiếp' }).click()
  await page.getByRole('radio', { name: /우체국/ }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Đã lưu' })).toBeVisible()
  await context.setOffline(false)

  // After a reload the attempt opens at the first question without an answer, with the earlier answers kept.
  await page.reload()
  const strip = page.getByRole('list', { name: 'Danh sách câu hỏi' })
  await expect(strip.getByRole('button', { name: /^Câu 3,/ })).toHaveAttribute('aria-current', 'step')
  await expect(page.getByText('Đã trả lời 2/4')).toBeVisible()
  await page.getByRole('radio', { name: /매일 아홉 시에 문을 엽니다/ }).click()

  // The strip of question numbers jumps to a question and shows what is left.
  await expect(page.getByText('Đã trả lời 3/4')).toBeVisible()
  await strip.getByRole('button', { name: 'Câu 4, chưa trả lời' }).click()
  await page.getByRole('textbox').fill(' seoul ')
  await page.getByRole('button', { name: 'Nộp bài' }).click()
  await page.getByRole('alertdialog', { name: 'Nộp bài?' }).getByRole('button', { name: 'Nộp bài' }).click()

  const summary = page.getByRole('region', { name: 'Tóm tắt kết quả' })
  await expect(summary).toContainText('10/10')
  await expect(summary).toContainText('Cấp độ ước tính: 2')
  await expect(page.getByRole('list', { name: 'Điểm từng phần' })).toContainText('Nghe')
  expect(calls).toEqual([])

  // The history of the format now has the attempt.
  await page.goto('/exams/history')
  await expect(page.getByRole('list', { name: 'Các lượt đã nộp' })).toContainText('Thi thử · Cả đề')
  await expect(page.getByRole('region', { name: 'Tiến bộ thi thử' })).toContainText('10/10')
  expect(await fitsWidth(page)).toBe(true)
})

test('a running attempt can be dropped from the exam page, after a confirmation', async ({ page }) => {
  await openExams(page, `/exams/${EXAM}`)
  await page.getByRole('button', { name: 'Làm bài' }).click()
  await page.getByRole('dialog', { name: 'Làm bài' }).getByRole('button', { name: 'Bắt đầu' }).click()
  await expect(page.getByRole('button', { name: 'Kiểm tra' })).toBeVisible()
  await page.getByRole('button', { name: 'Thoát làm bài' }).click()
  await page.getByRole('alertdialog', { name: 'Thoát làm bài?' }).getByRole('button', { name: 'Thoát' }).click()

  await expect(page.getByRole('list', { name: 'Đang làm dở' })).toContainText('Làm tiếp')

  // The home page puts the running attempt first (BUSINESS_RULES §6f).
  await page.goto('/study')
  const next = page.getByRole('region', { name: 'Đang thi dở Đề mô phỏng TOPIK I số 1' })
  await expect(next).toContainText('0/2 câu')
  await expect(next).toContainText('Luyện tập · Nghe')
  await expect(next.getByRole('link', { name: 'Làm tiếp' })).toHaveAttribute('href', /^\/exams\/attempts\/[^/]+$/)
  await expect(homeTiles(page).getByRole('link', { name: /^Lịch sử thi\s*Chưa có lượt nào/ })).toBeVisible()
  expect(await fitsWidth(page)).toBe(true)
  await page.goto(`/exams/${EXAM}`)

  await chooseMenuItem(page, 'Quản lý đề', /Bỏ lượt đang làm: Luyện tập · Nghe/)
  await page.getByRole('alertdialog', { name: 'Bỏ lượt đang làm?' }).getByRole('button', { name: 'Bỏ lượt này' }).click()
  await expect(page.getByText('Bạn chưa làm đề này')).toBeVisible()
  expect(await rows(page, 'SELECT id FROM exam_attempts')).toEqual([])
})

test('an exam not on the device asks to be downloaded first, and cannot start offline until it is (D7, D8)', async ({ page, context }) => {
  await openExams(page, `/exams/${EXAM}`, { downloaded: false })
  const start = page.getByRole('button', { name: 'Làm bài' })

  // Offline: nothing to start, and the page says why; it opens again with the connection.
  await context.setOffline(true)
  await expect(page.getByText('Đề này chưa được tải về máy. Hãy kết nối Internet để tải đề.')).toBeVisible()
  await expect(start).toBeDisabled()
  await context.setOffline(false)
  await expect(start).toBeEnabled()

  await start.click()
  const ask = page.getByRole('dialog', { name: 'Tải đề về máy?' })
  await expect(ask).toContainText('Không tải thì chỉ làm được khi có kết nối Internet.')
  expect(await fitsWidth(page)).toBe(true)
  await ask.getByRole('button', { name: 'Tải về máy' }).click()
  await expect(page.getByRole('status').filter({ hasText: /Đang tải đề về máy|Mất kết nối/ })).toBeVisible()
  await expect(start).toBeDisabled()

  // The stream brings the content: the choice of mode opens by itself, and the page says the exam is on the device.
  await deliverExamContent(page)
  await expect(page.getByRole('dialog', { name: 'Làm bài' })).toBeVisible()
  await page.getByRole('dialog', { name: 'Làm bài' }).getByRole('button', { name: 'Huỷ' }).click()
  await expect(page.getByText(/^Đã tải về máy · \d+ KB$/)).toBeVisible()
  await chooseMenuItem(page, 'Quản lý đề', 'Xoá bản tải về máy')
  await expect(page.getByRole('alertdialog', { name: 'Xoá bản tải của đề này?' })).toContainText('Lịch sử thi của bạn vẫn còn.')
})

test.describe('on a 360 px phone', () => {
  test.use({ viewport: { width: 360, height: 640 } })

  test('the attempt keeps its clock, its menu and its two buttons on screen', async ({ page }, testInfo) => {
    runInFirstProjectOnly(testInfo)
    await openExams(page, `/exams/${EXAM}`)
    await page.getByRole('button', { name: 'Làm bài' }).click()
    const start = page.getByRole('dialog', { name: 'Làm bài' })
    await start.getByRole('radio', { name: /Thi thử/ }).click()
    await start.getByRole('button', { name: 'Bắt đầu' }).click()
    const clock = page.getByLabel(/^Còn /)
    await expect(clock).toBeVisible()
    // The exam's title is one line that does not fit: it is cut short, and nothing after it is pushed off the screen.
    for (const control of [clock, page.getByRole('button', { name: 'Thao tác' }), page.getByRole('button', { name: 'Câu tiếp' }), page.getByRole('status').filter({ hasText: 'Đã lưu' })]) {
      const box = await control.boundingBox()
      expect(box !== null && box.x >= 0 && box.x + box.width <= 360, await control.textContent() ?? '').toBe(true)
    }
    expect(await fitsWidth(page)).toBe(true)
    await page.getByRole('button', { name: 'Câu tiếp' }).click()
    await page.getByRole('button', { name: 'Câu tiếp' }).click()
    await expect(page.getByText('이 글의 내용과 같은 것을 고르십시오.')).toBeVisible()
    expect(await fitsWidth(page)).toBe(true)
  })
})
