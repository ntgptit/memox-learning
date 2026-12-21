import { expect, test } from '@playwright/test'

import { classBackend, mockClassBackend, sampleClass, sampleMyExam, withResults } from './class-fixture.js'
import { mockExamBackend } from './exam-fixture.js'
import { EXAM, mockExamMedia, seedExamDevice, VERSION } from './exam-fixture.js'
import { authoringBackend, chooseMenuItem, describeEachColorScheme, expectNoViolations, localRows, mockExamBuilder, openSignedIn, sampleAuthoringExam } from './support.js'

// Classes of the Education Platform (BUSINESS_RULES §6i, WBS-EDU-UI-001..004, QA-001): the "Lớp học" tab only for a user
// who may teach, the class list, a class with its code and students. The class RPCs are answered by class-fixture.ts.

const nav = (page: import('@playwright/test').Page) => page.getByRole('navigation', { name: 'Điều hướng chính' }).first()
const noSideScroll = (page: import('@playwright/test').Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)

test('a learner sees no teaching tab and is sent home from /teach', async ({ page }) => {
  await openSignedIn(page, '/study', { mocks: mockClassBackend(classBackend([sampleClass()], false)) })
  await expect(nav(page).getByRole('link', { name: 'Trang chủ' })).toBeVisible()
  await expect(nav(page).getByRole('link', { name: 'Lớp học' })).toHaveCount(0)
  await page.goto('/teach')
  await expect(page).toHaveURL(/\/study$/)
})

test('a teacher opens a class from the tab, sees its code and removes a student', async ({ page }) => {
  const backend = classBackend([sampleClass(), sampleClass({ id: 'c2', name: 'Lớp cũ', archived_at: '2026-11-10T00:00:00Z', members: [] })])
  await openSignedIn(page, '/study', { mocks: mockClassBackend(backend) })

  await nav(page).getByRole('link', { name: 'Lớp học' }).click()
  await expect(page).toHaveURL(/\/teach$/)
  const list = page.getByRole('list', { name: 'Lớp đang dạy' })
  await expect(list.getByRole('link')).toHaveCount(1)
  await expect(list).toContainText('2 học viên')
  await expect(page.getByRole('button', { name: 'Lớp đã lưu trữ (1)' })).toBeVisible()
  expect(await noSideScroll(page)).toBe(true)

  await list.getByRole('link', { name: /TOPIK I/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: /TOPIK I/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Mã lớp K7MQ 2XPA/ })).toBeVisible()
  expect(await noSideScroll(page)).toBe(true)

  const students = page.getByRole('list', { name: 'Học viên (2)' })
  await students.getByRole('button', { name: 'Tuỳ chọn cho Nguyễn Thị Lan' }).click()
  await page.getByRole('menuitem', { name: 'Xoá khỏi lớp' }).or(page.getByRole('button', { name: 'Xoá khỏi lớp' })).first().click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Xoá khỏi lớp' }).click()
  await expect.poll(() => backend.calls.filter((call) => call.name === 'fc_classes_remove_class_member').map((call) => call.body)).toEqual([{ p_class: 'c1', p_user: 'u1' }])
  await expect(page.getByRole('list', { name: 'Học viên (1)' })).not.toContainText('Nguyễn Thị Lan')
})

test('a teacher gives an exam to the class in two steps and sees it with its progress (UI-005)', async ({ page }) => {
  const backend = classBackend([sampleClass()])
  await openSignedIn(page, '/teach/classes/c1', { mocks: mockClassBackend(backend) })
  await expect(page.getByText('Chưa giao đề nào. Chọn “Giao đề” để giao cho cả lớp.')).toBeVisible()

  await page.getByRole('button', { name: 'Giao đề' }).click()
  const step1 = page.getByRole('dialog', { name: 'Chọn đề' })
  await step1.getByRole('radio', { name: /Đề mô phỏng TOPIK I số 2/ }).click()
  await step1.getByRole('button', { name: 'Tiếp' }).click()
  const step2 = page.getByRole('dialog', { name: 'Cài đặt bài giao' })
  await step2.getByRole('button', { name: 'Thi thử' }).click()
  expect(await noSideScroll(page)).toBe(true)
  await step2.getByRole('button', { name: 'Giao cho 2 học viên' }).click()

  const list = page.getByRole('list', { name: 'Bài giao của lớp' })
  await expect(list).toContainText('Đề mô phỏng TOPIK I số 2')
  await expect(list).toContainText('0/2')
  expect(backend.calls.find((call) => call.name === 'fc_classes_create_class_assignment')?.body).toMatchObject({ p_class: 'c1', p_version: 'v2', p_mode: 'mock', p_settings: { max_attempts: 1, grading_policy: 'first' } })
})

test('a teacher gives an exam to some students, then changes who it is for from its menu (UI-021)', async ({ page }) => {
  const backend = classBackend([sampleClass()])
  await openSignedIn(page, '/teach/classes/c1', { mocks: mockClassBackend(backend) })
  await page.getByRole('button', { name: 'Giao đề' }).click()
  const step1 = page.getByRole('dialog', { name: 'Chọn đề' })
  await step1.getByRole('radio', { name: /Đề mô phỏng TOPIK I số 2/ }).click()
  await step1.getByRole('button', { name: 'Tiếp' }).click()
  const step2 = page.getByRole('dialog', { name: 'Cài đặt bài giao' })
  await step2.getByRole('button', { name: /Một số học viên/ }).click()
  await expect(step2.getByRole('button', { name: 'Giao cho 0 học viên' })).toBeDisabled()
  await step2.getByRole('list', { name: 'Giao cho' }).getByRole('checkbox', { name: 'Nguyễn Thị Lan' }).click()
  await expect(step2.getByText('Đã chọn 1. Người vào lớp sau không tự nhận bài này.')).toBeVisible()
  expect(await noSideScroll(page)).toBe(true)
  await step2.getByRole('button', { name: 'Giao cho 1 học viên' }).click()
  expect(backend.calls.find((call) => call.name === 'fc_classes_create_class_assignment')?.body).toMatchObject({ p_settings: { scope: 'targets', targets: ['u1'] } })

  const list = page.getByRole('list', { name: 'Bài giao của lớp' })
  await expect(list).toContainText('Luyện tập · 1 học viên')
  await list.getByRole('link', { name: /Đề mô phỏng TOPIK I số 2/ }).click()
  await chooseMenuItem(page, 'Quản lý bài giao', 'Đổi học viên được giao')
  const sheet = page.getByRole('dialog', { name: 'Học viên được giao', exact: true })
  await expect(sheet.getByRole('checkbox', { name: 'Nguyễn Thị Lan' })).toBeChecked()
  await sheet.getByRole('checkbox', { name: 'Trần Hoàng Phương Thảo Nguyên' }).click()
  await sheet.getByRole('button', { name: 'Lưu · 2 học viên' }).click()
  await expect(sheet).toHaveCount(0)
  expect(backend.calls.find((call) => call.name === 'fc_classes_set_class_assignment_targets')?.body).toEqual({ p_assignment: 'a1', p_users: ['u1', 'u2'] })
})

test('a teacher shows the class list to students, who then see their classmates by name only (UI-019)', async ({ page }) => {
  const backend = classBackend([sampleClass()])
  await openSignedIn(page, '/teach/classes/c1', { mocks: mockClassBackend(backend) })
  const toggle = page.getByRole('switch', { name: 'Học viên thấy danh sách lớp' })
  await expect(toggle).not.toBeChecked()
  await toggle.click()
  await expect(toggle).toBeChecked()
  expect(backend.calls.find((call) => call.name === 'fc_classes_set_class_show_student_list')?.body).toEqual({ p_class: 'c1', p_show: true })
})

test('a student sees "Bạn cùng lớp" only while the teacher shows it (UI-019)', async ({ page }) => {
  const backend = classBackend([sampleClass()], false)
  backend.learning.push({ id: 'c1', name: 'Tiếng Hàn tối thứ Ba', teacher_name: 'Cô An', joined_at: '2026-11-12T00:00:00Z', archived_at: null, show_student_list: true })
  await openSignedIn(page, '/classes/c1', { mocks: mockClassBackend(backend) })
  const mates = page.getByRole('list', { name: 'Bạn cùng lớp (2)' })
  await expect(mates).toContainText('Nguyễn Thị Lan')
  await expect(mates).not.toContainText('@')
  expect(await noSideScroll(page)).toBe(true)

  backend.learning[0]!.show_student_list = false
  await page.reload()
  await expect(page.getByRole('heading', { name: /Bài được giao/ })).toBeVisible()
  await expect(page.getByText(/Bạn cùng lớp/)).toHaveCount(0)
})

test('a teacher makes an invite link from the class menu, copies it and revokes it (UI-018)', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const backend = classBackend([sampleClass()])
  await openSignedIn(page, '/teach/classes/c1', { mocks: mockClassBackend(backend) })
  await chooseMenuItem(page, 'Quản lý lớp', 'Link mời')
  const sheet = page.getByRole('dialog', { name: 'Link mời' })
  await expect(sheet.getByText('Chưa có link nào đang dùng.')).toBeVisible()
  await sheet.getByRole('button', { name: /30 ngày/ }).click()
  await sheet.getByRole('button', { name: '10', exact: true }).click()
  expect(await noSideScroll(page)).toBe(true)
  await sheet.getByRole('button', { name: 'Tạo và sao chép link' }).click()
  expect(backend.calls.find((call) => call.name === 'fc_classes_create_class_invite_link')?.body).toEqual({ p_class: 'c1', p_days: 30, p_max_uses: 10 })
  const links = sheet.getByRole('list', { name: 'Link đang dùng' })
  await expect(links).toContainText('/join/tok1')
  await expect(links).toContainText('0/10 người')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/join\/tok1$/)

  await links.getByRole('button', { name: 'Thu hồi link' }).click()
  await expect(sheet.getByText('Chưa có link nào đang dùng.')).toBeVisible()
  expect(backend.calls.find((call) => call.name === 'fc_classes_revoke_class_invite')?.body).toEqual({ p_invite: 'i1' })
})

test('a learner opens an invite link, sets a name and lands in the class; a full or dead link says so (UI-018)', async ({ page }) => {
  const backend = classBackend([sampleClass()], false)
  backend.tokens = { good: 'c1', crowded: 'full' }
  await openSignedIn(page, '/join/crowded', { mocks: mockClassBackend(backend) })
  await expect(page.getByRole('heading', { level: 1, name: 'Bạn được mời vào một lớp' })).toBeVisible()
  await page.getByRole('textbox', { name: /Tên hiển thị trong lớp/ }).fill('Lan')
  await page.getByRole('button', { name: 'Vào lớp' }).click()
  await expect(page.getByRole('alert')).toHaveText('Link này đã đủ người. Xin giáo viên link mới.')
  expect(await noSideScroll(page)).toBe(true)

  await page.goto('/join/old')
  await page.getByRole('button', { name: 'Vào lớp' }).click()
  await expect(page.getByRole('alert')).toHaveText('Link này không còn dùng được. Xin giáo viên link mới hoặc mã lớp.')

  await page.goto('/join/good')
  await expect(page.getByRole('textbox', { name: /Tên hiển thị/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Vào lớp' }).click()
  await expect(page).toHaveURL(/\/classes\/c1$/)
  expect(backend.calls.filter((call) => call.name === 'fc_accounts_set_my_display_name').map((call) => call.body)).toEqual([{ p_name: 'Lan' }])
})

test('a teacher opens an assignment, reviews the attempt waiting and counts it (UI-007)', async ({ page }) => {
  const backend = withResults(classBackend([sampleClass()]))
  await openSignedIn(page, '/teach/classes/c1', { mocks: mockClassBackend(backend) })
  await page.getByRole('list', { name: 'Bài giao của lớp' }).getByRole('link', { name: /Đề mô phỏng TOPIK I số 1/ }).click()
  await expect(page).toHaveURL(/\/teach\/classes\/c1\/assignments\/a1$/)
  const list = page.getByRole('list', { name: 'Kết quả của học viên' })
  await expect(list).toContainText('142')
  expect(await noSideScroll(page)).toBe(true)

  await list.getByRole('button', { name: 'Duyệt lượt của Nguyễn Thị Lan' }).click()
  await page.getByRole('dialog', { name: 'Lượt chờ duyệt' }).getByRole('button', { name: 'Tính lượt này' }).click()
  await expect.poll(() => backend.calls.filter((call) => call.name === 'fc_exams_decide_pending_attempt').map((call) => call.body)).toEqual([{ p_attempt: 'x1', p_decision: 'count', p_note: null }])
  await expect(list.getByRole('button', { name: /^Duyệt lượt/ })).toHaveCount(0)
  await expect(list).toContainText('138')
})

test('a teacher creates a class and lands on it', async ({ page }) => {
  const backend = classBackend()
  await openSignedIn(page, '/teach', { mocks: mockClassBackend(backend) })
  await expect(page.getByText('Chưa có lớp nào', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Tạo lớp' }).click()
  const dialog = page.getByRole('dialog', { name: 'Tạo lớp' })
  await dialog.getByLabel(/Tên lớp/).fill('  Lớp tối thứ Ba ')
  await dialog.getByRole('button', { name: 'Tạo lớp' }).click()
  await expect(page).toHaveURL(/\/teach\/classes\/c1$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Lớp tối thứ Ba' })).toBeVisible()
  expect(backend.calls.find((call) => call.name === 'fc_classes_create_class')?.body).toEqual({ p_name: 'Lớp tối thứ Ba' })
})

test('a learner joins a class with a pasted code from the home tile, then leaves it', async ({ page }) => {
  // A class of someone else: the learner is not a teacher, the code is the only way in.
  const backend = classBackend([sampleClass()], false)
  await openSignedIn(page, '/study', { mocks: mockClassBackend(backend) })

  await page.getByRole('link', { name: /Vào lớp/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Vào lớp bằng mã' })
  const code = sheet.getByLabel('Mã lớp')
  // The official InputOTP takes 8 letters or digits as typed (a pasted 'k7mq-2xpa' goes through normalizeJoinCode).
  await code.fill('zzzzzzzz')
  await sheet.getByLabel(/Tên hiển thị trong lớp/).fill('Lan')
  await sheet.getByRole('button', { name: 'Vào lớp' }).click()
  await expect(sheet.getByRole('alert')).toHaveText('Mã không đúng, đã tắt, hoặc lớp không nhận thêm học viên.')
  expect(await noSideScroll(page)).toBe(true)

  // A full code is cleared before the next one is typed (the official InputOTP takes a value over a full one as one more character).
  await code.fill('')
  await code.fill('k7mq2xpa')
  await sheet.getByRole('button', { name: 'Vào lớp' }).click()
  await expect(sheet).toBeHidden()
  const mine = page.getByRole('list', { name: 'Lớp của tôi' })
  await expect(mine).toContainText('Giáo viên: Cô An')
  expect(backend.displayName).toBe('Lan')
  await expect(page.getByRole('link', { name: /Vào lớp/ })).toHaveCount(0)

  await mine.getByRole('link', { name: /TOPIK I/ }).click()
  await expect(page).toHaveURL(/\/classes\/c1$/)
  await expect(page.getByText('Giáo viên chưa giao bài nào.')).toBeVisible()
  await page.getByRole('button', { name: 'Quản lý lớp của tôi' }).click()
  await page.getByRole('menuitem', { name: 'Rời lớp' }).or(page.getByRole('button', { name: 'Rời lớp' })).first().click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Rời lớp' }).click()
  await expect(page).toHaveURL(/\/study$/)
  await expect(page.getByRole('list', { name: 'Lớp của tôi' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /Vào lớp/ })).toBeVisible()
})

test('a learner takes an assignment from its exam page: the mode is set by the assignment and the attempt carries it (UI-006)', async ({ page }) => {
  const backend = classBackend([sampleClass()], false)
  backend.mine.push({
    id: 'a1', class_id: 'c1', class_name: 'Tiếng Hàn tối thứ Ba', exam_id: EXAM, exam_title: 'Đề mô phỏng TOPIK I số 1', version_id: VERSION, mode: 'mock',
    opens_at: null, due_at: '2099-11-20T14:00:00Z', max_attempts: 1, grading_policy: 'first', status: 'open', counted_attempts: 0, attempts_left: 1, score: null,
  })
  await openSignedIn(page, `/exams/${EXAM}?assignment=a1`, {
    mocks: async (target) => {
      await mockExamMedia(target)
      await mockClassBackend(backend)(target)
    },
  })
  await seedExamDevice(page)
  await expect(page.getByRole('region', { name: 'Bài giao · Tiếng Hàn tối thứ Ba' })).toContainText('còn 1 lượt')
  await page.getByRole('button', { name: 'Làm bài giao' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('radiogroup', { name: /Chế độ|Cách làm/ })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Bắt đầu' }).click()
  await expect(page).toHaveURL(/\/exams\/attempts\//)
  const attemptId = /attempts\/([^/?]+)/.exec(page.url())?.[1]
  await expect.poll(async () => localRows(page, 'SELECT assignment_id FROM exam_attempts WHERE id = ?', [attemptId])).toEqual([{ assignment_id: 'a1' }])
  expect(backend.calls.some((call) => call.name === 'fc_classes_register_assignment_attempt' && call.body.p_assignment === 'a1' && call.body.p_attempt === attemptId)).toBe(true)
})

test('the home page offers the assignment to do and the class page lists it (UI-006)', async ({ page }) => {
  const backend = classBackend([sampleClass()], false)
  backend.learning.push({ id: 'c1', name: 'Tiếng Hàn tối thứ Ba', teacher_name: 'Cô An', joined_at: '2026-11-12T00:00:00Z', archived_at: null })
  backend.mine.push({
    id: 'a1', class_id: 'c1', class_name: 'Tiếng Hàn tối thứ Ba', exam_id: EXAM, exam_title: 'Đề mô phỏng TOPIK I số 1', version_id: VERSION, mode: 'mock',
    opens_at: null, due_at: '2099-11-20T14:00:00Z', max_attempts: 1, grading_policy: 'first', status: 'open', counted_attempts: 0, attempts_left: 1, score: null,
  })
  await openSignedIn(page, '/study', { mocks: mockClassBackend(backend) })
  const next = page.getByRole('region', { name: /Bài được giao/ })
  await expect(next).toContainText('Đề mô phỏng TOPIK I số 1')
  await expect(next.getByRole('link', { name: 'Làm bài' })).toHaveAttribute('href', `/exams/${EXAM}?assignment=a1`)

  await page.getByRole('list', { name: 'Lớp của tôi' }).getByRole('link', { name: /Tiếng Hàn tối thứ Ba/ }).click()
  const list = page.getByRole('list', { name: 'Bài được giao' })
  await expect(list.getByRole('link', { name: /Đề mô phỏng TOPIK I số 1/ })).toContainText('Chưa làm')
  expect(await noSideScroll(page)).toBe(true)
})

test('three roles: a teacher gives an exam, a learner takes it offline, the teacher reviews the attempt the server could not decide (QA-002)', async ({ browser }) => {
  const backend = classBackend([sampleClass()])

  // 1. The teacher gives the exam to the class.
  const teacher = await browser.newPage()
  await openSignedIn(teacher, '/teach/classes/c1', { mocks: mockClassBackend(backend) })
  await teacher.getByRole('button', { name: 'Giao đề' }).click()
  await teacher.getByRole('dialog', { name: 'Chọn đề' }).getByRole('radio', { name: /Đề mô phỏng TOPIK I số 2/ }).click()
  await teacher.getByRole('button', { name: 'Tiếp' }).click()
  await teacher.getByRole('dialog', { name: 'Cài đặt bài giao' }).getByRole('button', { name: 'Thi thử' }).click()
  await teacher.getByRole('button', { name: 'Giao cho 2 học viên' }).click()
  await expect(teacher.getByRole('list', { name: 'Bài giao của lớp' })).toContainText('0/2')
  const given = backend.assignments[0] as { id: string; mode: string; max_attempts: number | null }
  await teacher.close()

  // 2. The learner sees it on the home page and takes it with no connection: the attempt starts and keeps the assignment.
  backend.capabilities = []
  backend.learning.push({ id: 'c1', name: 'TOPIK I — lớp sáng thứ Bảy', teacher_name: 'Cô An', joined_at: '2026-11-12T00:00:00Z', archived_at: null })
  backend.mine.push({
    id: given.id, class_id: 'c1', class_name: 'TOPIK I — lớp sáng thứ Bảy', exam_id: EXAM, exam_title: 'Đề mô phỏng TOPIK I số 1', version_id: VERSION, mode: given.mode,
    opens_at: null, due_at: null, max_attempts: given.max_attempts, grading_policy: 'first', status: 'open', counted_attempts: 0, attempts_left: given.max_attempts, score: null,
  })
  backend.offline = true
  const learner = await browser.newPage()
  await openSignedIn(learner, '/study', {
    mocks: async (target) => {
      await mockExamMedia(target)
      await mockClassBackend(backend)(target)
    },
  })
  await seedExamDevice(learner)
  await learner.getByRole('region', { name: /Bài được giao/ }).getByRole('link', { name: 'Làm bài' }).click()
  await learner.getByRole('button', { name: 'Làm bài giao' }).click()
  await learner.getByRole('dialog').getByRole('button', { name: 'Bắt đầu' }).click()
  await expect(learner).toHaveURL(/\/exams\/attempts\//)
  const attemptId = /attempts\/([^/?]+)/.exec(learner.url())?.[1]
  await expect.poll(async () => localRows(learner, 'SELECT assignment_id FROM exam_attempts WHERE id = ?', [attemptId])).toEqual([{ assignment_id: given.id }])
  await learner.close()

  // 3. Uploaded without a registration after the assignment changed, the server leaves it pending (§6.4.1, AC-30): the teacher
  //    sees no score for it until they review it, then counts it.
  backend.results[given.id] = [
    {
      user_id: 'u1', display_name: 'Nguyễn Thị Lan', in_class: true, status: 'pending', score: null, counted_count: 0, pending_count: 1,
      attempts: [{ id: attemptId, assignment_status: 'pending_verification', assignment_note: 'revoked', status: 'submitted', skill: null, received_at: '2026-11-18T05:40:00Z', submitted_at: '2026-11-18T05:30:00Z', late: false, total_score: 6, max_score: 10, level: 1 }],
    },
  ]
  const review = await browser.newPage()
  backend.capabilities = [{ scope_kind: 'personal', scope_id: null, capability: 'class.create' }]
  await openSignedIn(review, `/teach/classes/c1/assignments/${given.id}`, { mocks: mockClassBackend(backend) })
  const results = review.getByRole('list', { name: 'Kết quả của học viên' })
  await expect(results).toContainText('1 lượt chờ duyệt')
  await expect(results).not.toContainText('6/10')
  await results.getByRole('button', { name: 'Duyệt lượt của Nguyễn Thị Lan' }).click()
  await review.getByRole('dialog', { name: 'Lượt chờ duyệt' }).getByRole('button', { name: 'Tính lượt này' }).click()
  await expect.poll(() => backend.calls.filter((call) => call.name === 'fc_exams_decide_pending_attempt').map((call) => call.body.p_attempt)).toEqual([attemptId])
  await review.close()
})

describeEachColorScheme(() => {
  test('the teaching screens have no axe violations', async ({ page }) => {
    await openSignedIn(page, '/teach', { mocks: mockClassBackend(classBackend([sampleClass()])) })
    await expect(page.getByRole('list', { name: 'Lớp đang dạy' })).toBeVisible()
    await expectNoViolations(page, 'teaching classes')
    await page.getByRole('link', { name: /TOPIK I/ }).click()
    await expect(page.getByRole('list', { name: 'Học viên (2)' })).toBeVisible()
    await expectNoViolations(page, 'class detail')
    await page.getByRole('button', { name: 'Giao đề' }).click()
    await page.getByRole('dialog', { name: 'Chọn đề' }).getByRole('radio', { name: /Đề mô phỏng TOPIK I số 2/ }).click()
    await page.getByRole('button', { name: 'Tiếp' }).click()
    await expect(page.getByRole('dialog', { name: 'Cài đặt bài giao' })).toBeVisible()
    await expectNoViolations(page, 'assign exam sheet')
    await page.getByRole('dialog', { name: 'Cài đặt bài giao' }).getByRole('button', { name: /Một số học viên/ }).click()
    await expect(page.getByRole('list', { name: 'Giao cho' })).toBeVisible()
    await expectNoViolations(page, 'assign exam sheet, some students')
  })

  test('the invite link sheet and the join-by-link page have no axe violations', async ({ page }) => {
    const backend = classBackend([sampleClass()])
    backend.invites.push({ id: 'i9', class_id: 'c1', expires_at: '2099-11-21T00:00:00Z', max_uses: null, used_count: 4, revoked_at: null, created_at: '2026-11-14T00:00:00Z' })
    await openSignedIn(page, '/teach/classes/c1', { mocks: mockClassBackend(backend) })
    await chooseMenuItem(page, 'Quản lý lớp', 'Link mời')
    await expect(page.getByRole('list', { name: 'Link đang dùng' })).toContainText('4 người đã vào')
    await expectNoViolations(page, 'invite link sheet')
    await page.goto('/join/abc')
    await expect(page.getByRole('textbox', { name: /Tên hiển thị trong lớp/ })).toBeVisible()
    await expectNoViolations(page, 'join by link')
  })

  test('the results screen and the review sheet have no axe violations', async ({ page }) => {
    await openSignedIn(page, '/teach/classes/c1/assignments/a1', { mocks: mockClassBackend(withResults(classBackend([sampleClass()]))) })
    await expect(page.getByRole('list', { name: 'Kết quả của học viên' })).toBeVisible()
    await expectNoViolations(page, 'assignment results')
    await page.getByRole('button', { name: 'Duyệt lượt của Nguyễn Thị Lan' }).click()
    await expect(page.getByRole('dialog', { name: 'Lượt chờ duyệt' })).toBeVisible()
    await expectNoViolations(page, 'review attempt sheet')
  })

  test('the learner class page has no axe violations', async ({ page }) => {
    const backend = classBackend([sampleClass()], false)
    backend.learning.push({ id: 'c1', name: 'Tiếng Hàn tối thứ Ba', teacher_name: 'Cô An', joined_at: '2026-11-12T00:00:00Z', archived_at: null, show_student_list: true })
    await openSignedIn(page, '/classes/c1', { mocks: mockClassBackend(backend) })
    await expect(page.getByText('Giáo viên chưa giao bài nào.')).toBeVisible()
    await expect(page.getByRole('list', { name: 'Bạn cùng lớp (2)' })).toBeVisible()
    await expectNoViolations(page, 'learner class page')
  })

  test('the join sheet has no axe violations', async ({ page }) => {
    await openSignedIn(page, '/study', { mocks: mockClassBackend(classBackend([sampleClass()], false)) })
    await page.getByRole('link', { name: /Vào lớp/ }).click()
    await expect(page.getByRole('dialog', { name: 'Vào lớp bằng mã' }).getByLabel(/Tên hiển thị trong lớp/)).toBeVisible()
    await expectNoViolations(page, 'join class sheet')
  })
})

test('a teacher opens "Đề của tôi" from the tab, writes a new exam on a frame and authors it under /teach (§6i.2)', async ({ page }) => {
  const backend = classBackend([sampleClass()])
  backend.myExams = [sampleMyExam(), sampleMyExam({ id: 'e8', code: 'cu', title: 'Đề cũ', archived_at: '2026-11-10T00:00:00Z' })]
  const authoring = authoringBackend([])
  await openSignedIn(page, '/teach', { mocks: async (mocked) => { await mockClassBackend(backend)(mocked); await mockExamBuilder(mocked, authoring) } })

  const tile = page.getByRole('list', { name: 'Thư viện của tôi' }).getByRole('link', { name: /Đề của tôi/ })
  await expect(tile).toContainText('1 đề nháp')
  await expect(page.getByRole('list', { name: 'Thư viện của tôi' }).getByRole('link')).toHaveCount(1)
  await expect(page.getByRole('list', { name: 'Lớp đang dạy' }).getByRole('link')).toHaveCount(1)
  expect(await noSideScroll(page)).toBe(true)

  await tile.click()
  await expect(page).toHaveURL(/\/teach\/exams$/)
  const drafts = page.getByRole('list', { name: 'Đề nháp' })
  await expect(drafts.getByRole('link')).toHaveCount(1)
  await expect(drafts).toContainText('TOPIK I · 34/40 câu')
  await expect(drafts).toContainText('nháp')
  await expect(page.getByRole('button', { name: 'Đề đã lưu trữ (1)' })).toBeVisible()
  expect(await noSideScroll(page)).toBe(true)
  await expectNoViolations(page, 'my exams')

  // The code is made from the title, never asked (§6i.2); the exam is the teacher's own.
  await drafts.getByRole('button', { name: 'Soạn đề mới' }).click()
  const create = page.getByRole('dialog', { name: 'Đề mới' })
  await expect(create.getByText('30 câu · 40 phút · 100 điểm')).toBeVisible()
  await expect(create.getByRole('textbox', { name: /^Mã đề/ })).toHaveCount(0)
  await expectNoViolations(page, 'new exam dialog of a teacher')
  await create.getByRole('group', { name: 'Kỹ năng' }).getByRole('button', { name: 'Đọc' }).click()
  await create.getByRole('textbox', { name: /^Tên đề/ }).fill('Kiểm tra đọc tuần 7')
  await create.getByRole('button', { name: 'Tạo bản nháp' }).click()
  await expect(page).toHaveURL(/\/teach\/exams\/e10$/)
  expect(authoring.calls.find((call) => call.name === 'fc_exams_create_exam')?.body).toEqual({ p_title: 'Kiểm tra đọc tuần 7', p_code: 'kiem-tra-doc-tuan-7', p_blueprint_id: 'b2', p_audio_mode: null, p_personal: true })
  await expect(page.getByRole('heading', { level: 1, name: 'Kiểm tra đọc tuần 7' })).toBeVisible()

  // The authoring screen in the teacher's site: no address of the admin site, no vocabulary link, no source to choose.
  expect(await page.locator('a[href^="/admin"]').count()).toBe(0)
  await page.getByRole('button', { name: 'Quản lý đề' }).click()
  await expect(page.getByRole('menuitem', { name: /Thi thử/ }).or(page.getByRole('button', { name: /Thi thử/ })).first()).toBeVisible()
  await expect(page.getByRole('menuitem', { name: /từ vựng/ }).or(page.getByRole('button', { name: /từ vựng/ }))).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Thêm nhóm câu' }).click()
  const group = page.getByRole('dialog', { name: 'Nhóm câu mới' })
  await expect(group.getByText('Nguồn nội dung')).toHaveCount(0)
  await group.getByRole('textbox', { name: /^Bài đọc dùng chung/ }).fill('구립 도서관 주말 독서 모임에 오세요.')
  await group.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByRole('listitem', { name: 'Nhóm mới · từ câu 1' })).toContainText('구립 도서관')
  expect(await noSideScroll(page)).toBe(true)
  await expectNoViolations(page, 'teacher exam authoring')
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await expect(page).toHaveURL(/\/teach\/exams$/)
})

test('a teacher uploads an audio file of their own for a listening group, and is told when the quota is full (UI-011)', async ({ page }) => {
  const backend = classBackend([sampleClass()])
  const authoring = authoringBackend([{ ...sampleAuthoringExam(), id: 'e9', personal: true, audio_mode: 'per_group', audio_media: null, groups: [] }])
  await openSignedIn(page, '/teach/exams/e9', { mocks: async (mocked) => { await mockClassBackend(backend)(mocked); await mockExamBuilder(mocked, authoring) } })
  await page.getByRole('button', { name: 'Thêm nhóm câu' }).click()
  const group = page.getByRole('dialog', { name: 'Nhóm câu mới' })
  const audio = group.locator('input[type="file"][aria-label="Âm thanh của nhóm"]')

  // A full quota: the upload is refused with a message of its own and nothing is attached.
  backend.quotaFull = true
  await audio.setInputFiles({ name: 'bai-nghe.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('abc') })
  await expect(group.getByRole('alert')).toHaveText('Hết dung lượng media của bạn. Xoá bớt tệp rồi tải lại.')

  // With room: the file goes to the personal space and the group takes it.
  backend.quotaFull = false
  await audio.setInputFiles({ name: 'bai-nghe.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('abc') })
  await expect(group.getByText('bai-nghe.mp3')).toBeVisible()
  expect(backend.calls.filter((call) => call.name === 'media:upload-url').at(-1)?.body).toMatchObject({ space: 'personal', mimeType: 'audio/mpeg' })
  await expectNoViolations(page, 'group dialog with upload')
  await group.getByRole('button', { name: 'Lưu' }).click()
  await expect(group).toBeHidden()
  expect(authoring.calls.find((call) => call.name === 'fc_exams_save_group')?.body).toMatchObject({ p_exam: 'e9', p_id: null, p_group: { media_id: 'm9' } })
})

test('11.3 end to end: a teacher tries their own exam under /teach (QA-003)', async ({ page }) => {
  const backend = classBackend([sampleClass()])
  await openSignedIn(page, '/teach/exams/e1', {
    mocks: async (mocked) => {
      await mockClassBackend(backend)(mocked)
      await mockExamBuilder(mocked, authoringBackend([{ ...sampleAuthoringExam(), personal: true }]))
      await mockExamBackend(mocked, { open: false })
    },
  })
  await expect(page.getByRole('heading', { level: 1, name: 'Đề luyện TOPIK I số 1' })).toBeVisible()
  await expect(page.getByRole('listitem', { name: 'Câu 1–2' })).toBeVisible()

  // A trial on the learner's screens, every way out back under /teach.
  await chooseMenuItem(page, 'Quản lý đề', 'Thi thử')
  await expect(page).toHaveURL(/\/teach\/exams\/e1\/trials$/)
  await expectNoViolations(page, 'teacher trials')
  await page.getByRole('button', { name: 'Bắt đầu thi thử' }).click()
  const start = page.getByRole('dialog', { name: 'Làm bài' })
  await start.getByRole('radio', { name: /Thi thử/ }).click()
  await start.getByRole('button', { name: 'Bắt đầu' }).click()
  await expect(page).toHaveURL(/\/teach\/exams\/e1\/trials\/[^/]+$/)
  await page.getByRole('radio', { name: /책을 소포로 보내기/ }).click()
  await chooseMenuItem(page, 'Thao tác', 'Nộp bài')
  await page.getByRole('alertdialog', { name: 'Nộp bài?' }).getByRole('button', { name: 'Nộp bài' }).click()
  await expect(page).toHaveURL(/\/teach\/exams\/e1\/trials\/[^/]+\/result$/)
  await expect(page.getByRole('region', { name: 'Tóm tắt kết quả' })).toContainText('Không tính vào số liệu của người học')
  expect(await page.locator('a[href^="/admin"]').count()).toBe(0)
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await expect(page).toHaveURL(/\/teach\/exams\/e1\/trials$/)
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await expect(page).toHaveURL(/\/teach\/exams\/e1$/)
})

test('a teacher cannot open another teacher\'s exam: it reads as not found (QA-003)', async ({ page }) => {
  const backend = classBackend([sampleClass()])
  await openSignedIn(page, '/teach/exams/e-of-a', { mocks: async (mocked) => { await mockClassBackend(backend)(mocked); await mockExamBuilder(mocked) } })
  await expect(page.getByText('Không tìm thấy đề')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Thử lại' })).toHaveCount(0)
})
