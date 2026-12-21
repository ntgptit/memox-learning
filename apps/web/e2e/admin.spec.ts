import { expect, test, type Page } from '@playwright/test'

import { adminList, auditLogRow, chooseMenuItem, clientLogRow, mockAuditLogs, mockClientLogs, mockContent, mockCuratedDecks, authoringBackend, FRAMES, mockDashboard, mockExamBuilder, mockExamReport, mockMedia, mockSettings, mockUsers, navLink, openSignedIn, runInFirstProjectOnly, userRow } from './support.js'
import { mockOrganizations, ORG_ID, type OrgCalls } from './org-fixture.js'

// The admin site is for users who hold the "admin" role (public.user_roles, read through fc_accounts_list_my_roles()): its own layout and menu next to the
// learner site, reached from the landing page "/" (dialog or remembered choice) or from Settings → Account.
// The backend is cut here (see support.ts); the logs the page reads are answered by a mock of the REST call.

const LOGS = [clientLogRow(), clientLogRow({ id: '22222222-2222-4222-8222-222222222222', level: 'warn', message: 'sync phase=offline pending=0 browserOnline=true' })]

/** An admin whose landing site is not chosen yet arrives at "/". */
async function arriveAtLanding(page: Page, defaultSite?: 'ask' | 'client' | 'admin') {
  await openSignedIn(page, '/decks', { admin: true, ...(defaultSite === undefined ? {} : { defaultSite }) })
  await mockClientLogs(page, LOGS)
  await page.goto('/')
}

test('an admin with no chosen site is asked at the landing page, and the choice leads to the admin site', async ({ page }) => {
  await arriveAtLanding(page)
  await expect(page.getByRole('dialog', { name: 'Bạn muốn vào trang nào?' })).toBeVisible()
  await page.getByRole('button', { name: 'Trang quản trị' }).click()

  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Tổng quan' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('from md the admin sidebar shows its pages under group headings, the way back last (ADM-NAV-01)', async ({ page }, testInfo) => {
  runInFirstProjectOnly(testInfo)
  await page.setViewportSize({ width: 1280, height: 800 })
  await openSignedIn(page, '/admin', { admin: true, mocks: mockDashboard })
  const sidebar = page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true')
  const sections = sidebar.getByRole('group')
  await expect(sections).toHaveCount(3)
  await expect(sidebar.getByRole('group', { name: 'Tổng quan & người dùng' }).getByRole('link', { name: 'Người dùng' })).toBeVisible()
  await expect(sidebar.getByRole('group', { name: 'Hệ thống' }).getByRole('link', { name: 'Nhật ký lỗi' })).toBeVisible()
  // The way back sits at the menu's foot, after every section.
  const links = sidebar.getByRole('link')
  await expect(links.last()).toHaveAccessibleName('Về trang học')
  await page.setViewportSize({ width: 768, height: 800 })
  await expect(sidebar.getByRole('group', { name: 'Hệ thống' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('the admin site has its own menu, not the learner one, and a way back', async ({ page }) => {
  await openSignedIn(page, '/admin', { admin: true })
  await expect(await navLink(page, 'Nhật ký lỗi')).toBeVisible()
  const menu = page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true')
  await expect(menu.getByRole('link', { name: 'Bộ thẻ' })).toHaveCount(0)
  await expect(menu.getByRole('link', { name: 'Cài đặt' })).toHaveCount(0)
  await page.keyboard.press('Escape')

  await (await navLink(page, 'Về trang học')).click()
  await expect(page).toHaveURL(/\/study$/)
  const learnerMenu = page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true')
  await expect(learnerMenu.getByRole('link', { name: 'Bộ thẻ' })).toBeVisible()
  await expect(learnerMenu.getByRole('link', { name: 'Nhật ký lỗi' })).toHaveCount(0)
})

test('the learner site is chosen from the dialog too, and Escape counts as the learner site', async ({ page }) => {
  await arriveAtLanding(page)
  await page.getByRole('button', { name: 'Trang học' }).click()
  await expect(page).toHaveURL(/\/study$/)

  await page.goto('/')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/study$/)
})

test('a remembered site is opened straight away, without asking', async ({ page }) => {
  await arriveAtLanding(page, 'admin')
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.goto('/decks')
  await openSignedIn(page, '/decks', { admin: true, defaultSite: 'client' })
  await page.goto('/')
  await expect(page).toHaveURL(/\/study$/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('Settings → Account offers an admin a link to the admin site and the default site', async ({ page }) => {
  await openSignedIn(page, '/settings/account', { admin: true })
  await mockClientLogs(page, LOGS)
  await expect(page.getByRole('combobox', { name: 'Trang mặc định khi đăng nhập' })).toBeVisible()
  await page.getByRole('link', { name: /^Mở trang quản trị/ }).click()
  await expect(page).toHaveURL(/\/admin$/)
})

test('the dashboard leads with the queue, then the learners and the content, and its rows open the pages', async ({ page }) => {
  let reads = 0
  page.on('request', (request) => {
    if (request.url().includes('fc_admin_get_dashboard_stats')) reads += 1
  })
  await openSignedIn(page, '/admin', { admin: true, mocks: mockDashboard })
  await expect(page.getByRole('heading', { level: 1, name: 'Tổng quan' })).toBeVisible()
  const queue = page.getByRole('region', { name: 'Cần xử lý' })
  await expect(queue.getByRole('link')).toHaveCount(3)
  await expect(queue.getByRole('link').first()).toContainText('lỗi từ thiết bị')
  await expect(page.getByRole('region', { name: 'Người học hoạt động (7 ngày)' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Nội dung và phiên học' })).toBeVisible()
  await expect(page.getByRole('figure', { name: 'Người học hoạt động mỗi ngày' })).toBeVisible()
  await page.getByRole('button', { name: 'Phiên học', exact: true }).click()
  await expect(page.getByRole('figure', { name: 'Phiên học mỗi ngày' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  // The dashboard's own "Tải lại" asks the server again.
  const before = reads
  await page.getByRole('button', { name: 'Tải lại' }).click()
  await expect.poll(() => reads).toBeGreaterThan(before)
  await expect(queue.getByRole('link')).toHaveCount(3)
  await queue.getByRole('link', { name: /lỗi từ thiết bị/ }).click()
  await expect(page).toHaveURL(/\/admin\/logs$/)
})

const PHONE_APP = clientLogRow({ level: 'warn', message: 'sync failed while connected', details: 'TypeError: network error', device: 'Android|app', received_at: '2026-11-09T10:05:00Z' })
const PHONE_CHROME = clientLogRow({ id: '33333333-3333-4333-8333-333333333333', message: 'sync connection failed', device: 'Android|Chrome', app_version: 'def5678', received_at: '2026-11-09T10:04:00Z' })
const OTHER_USER = clientLogRow({ id: '44444444-4444-4444-8444-444444444444', owner_id: 'dddddddd-1111-4111-8111-111111111111', email: 'minh@example.com', device: 'Windows|Edge', received_at: '2026-11-09T09:00:00Z' })

test('the log page starts from the users who sent logs, then shows one user by kind of device and version', async ({ page }) => {
  await openSignedIn(page, '/admin/logs', { admin: true, mocks: (p) => mockClientLogs(p, [PHONE_APP, PHONE_CHROME, OTHER_USER]) })
  // Rows on a phone, a table from md (admin list pattern): the same name either way.
  const users = page.getByRole('list', { name: 'Người dùng có nhật ký' }).or(page.getByRole('table', { name: 'Người dùng có nhật ký' }))
  await expect(users.getByRole('link')).toHaveCount(2)
  const learner = users.getByRole('link', { name: /learner@example\.com/ })
  const learnerRow = users.getByRole('listitem').or(users.getByRole('row')).filter({ hasText: 'learner@example.com' })
  await expect(learnerRow).toContainText('Android · App')
  await expect(learnerRow).toContainText('Android · Chrome')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await page.getByRole('textbox', { name: 'Email người dùng' }).fill('minh')
  await page.getByRole('textbox', { name: 'Email người dùng' }).press('Enter')
  await expect(users.getByRole('link')).toHaveCount(1)
  await page.getByRole('textbox', { name: 'Email người dùng' }).fill('')
  await expect(users.getByRole('link')).toHaveCount(2)

  await learner.click()
  await expect(page).toHaveURL(/\/admin\/logs\?owner=cccccccc-1111-4111-8111-111111111111$/)
  await expect(page.getByRole('heading', { level: 1, name: 'learner@example.com' })).toBeVisible()
  const logs = page.getByRole('list', { name: 'Nhật ký thiết bị' })
  await expect(logs.getByRole('listitem')).toHaveCount(2)
  await page.getByRole('button', { name: 'Android · Chrome' }).click()
  await expect(logs.getByRole('listitem')).toHaveCount(1)
  await expect(logs).toContainText('sync connection failed')
  await page.getByRole('button', { name: 'Tất cả' }).click()
  await logs.getByRole('button', { name: 'Bản def5678' }).click()
  await expect(page.getByRole('button', { name: 'Bỏ lọc bản def5678' })).toBeVisible()
  await expect(logs.getByRole('listitem')).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  // Back to the list: the browser's Back and the link both work.
  await page.goBack()
  await expect(users.getByRole('link')).toHaveCount(2)
  await users.getByRole('link', { name: /minh@example\.com/ }).click()
  await page.getByRole('button', { name: 'Mọi người dùng' }).click()
  await expect(page).toHaveURL(/\/admin\/logs$/)
})

test('a log entry shows the first line of its exception, and the rest on request', async ({ page }) => {
  const details = ['TypeError: Failed to fetch', '  at Bn.fetch (sync-runtime.js:103:3594)', 'probe: powersync=unreachable (TypeError: Failed to fetch) 4ms · supabase=reachable 180ms', 'token: expires in 3598s'].join('\n')
  await openSignedIn(page, '/admin/logs?owner=cccccccc-1111-4111-8111-111111111111', {
    admin: true,
    mocks: (p) => mockClientLogs(p, [clientLogRow({ details }), clientLogRow({ id: '22222222-2222-4222-8222-222222222222', message: 'one line only', details: 'Error: short' })]),
  })

  // Collapsed: the name and message of the exception, nothing of the stack or the diagnostics.
  const entry = page.getByRole('listitem').filter({ hasText: 'PowerSync connect failed' })
  await expect(entry.getByText('TypeError: Failed to fetch', { exact: true })).toBeVisible()
  await expect(entry.getByText('probe: powersync')).toHaveCount(0)
  // An exception of one line has nothing to open.
  await expect(page.getByRole('button', { name: 'Xem chi tiết' })).toHaveCount(1)

  await entry.getByRole('button', { name: 'Xem chi tiết' }).click()
  await expect(entry.getByText('probe: powersync=unreachable')).toBeVisible()
  await expect(entry.getByText('token: expires in 3598s')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await entry.getByRole('button', { name: 'Thu gọn' }).click()
  await expect(entry.getByText('probe: powersync')).toHaveCount(0)
})

test('the content page lists tags and sources, and the tag form suggests a code from the name', async ({ page }) => {
  await openSignedIn(page, '/admin', { admin: true })
  await mockContent(page)
  await (await navLink(page, 'Học liệu')).click()
  await expect(page).toHaveURL(/\/admin\/content$/)
  await page.getByRole('tab', { name: 'Phân loại' }).click()
  await expect(adminList(page, 'Kỳ thi')).toContainText('TOPIK I')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.getByRole('button', { name: 'Thêm thẻ' }).click()
  const dialog = page.getByRole('dialog', { name: 'Thẻ phân loại mới' })
  await dialog.getByRole('textbox', { name: /Tên/ }).fill('Du lịch')
  await expect(dialog.getByRole('textbox', { name: /Mã/ })).toHaveValue('du-lich')
  await dialog.getByRole('button', { name: 'Huỷ' }).click()
  await page.getByRole('tab', { name: 'Nguồn' }).click()
  await expect(adminList(page, 'Nguồn nội dung')).toContainText('Tự biên soạn')
})

test('curated decks: the list opens a draft, its cards are listed, and a card needs both sides', async ({ page }) => {
  // The decks tab is the default one, so the mocks go in before the page is opened from the menu.
  await openSignedIn(page, '/admin', { admin: true })
  await mockContent(page)
  await mockCuratedDecks(page)
  await (await navLink(page, 'Học liệu')).click()
  const list = adminList(page, 'Bộ thẻ mẫu')
  await expect(list).toContainText('Korean → Vietnamese')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await list.getByRole('link', { name: /Greetings/ }).click()
  await expect(page).toHaveURL(/\/admin\/content\/decks\/d1$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Greetings' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Thẻ (2)' })).toContainText('xin chào')
  await expect(page.getByRole('button', { name: 'Gửi duyệt' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.getByRole('button', { name: 'Thêm thẻ' }).click()
  const dialog = page.getByRole('dialog', { name: 'Thẻ mới' })
  const save = dialog.getByRole('button', { name: 'Lưu' })
  await dialog.getByRole('textbox', { name: /^Chữ/ }).first().fill('thanks')
  await expect(save).toBeDisabled()
  await dialog.getByRole('textbox', { name: /^Chữ/ }).nth(1).fill('cảm ơn')
  await expect(save).toBeEnabled()
})

test('curated decks: a CSV file is previewed with its bad rows, and only the good rows are imported', async ({ page }) => {
  await openSignedIn(page, '/admin', { admin: true })
  await mockContent(page)
  const imported: { p_deck: string; p_cards: { first_text: string }[] }[] = []
  await mockCuratedDecks(page, imported)
  await (await navLink(page, 'Học liệu')).click()
  await adminList(page, 'Bộ thẻ mẫu').getByRole('link', { name: /Greetings/ }).click()
  await chooseMenuItem(page, 'Quản lý bộ thẻ mẫu', 'Nhập từ tệp')
  const dialog = page.getByRole('dialog', { name: 'Nhập thẻ từ tệp' })
  await dialog.locator('input[type="file"]').setInputFiles({ name: 'words.csv', mimeType: 'text/csv', buffer: Buffer.from('word,meaning\nthanks,cảm ơn\nlonely,\nsorry,xin lỗi\n') })
  await expect(dialog.getByText('2 thẻ hợp lệ · 1 dòng lỗi')).toBeVisible()
  await expect(dialog.getByRole('list', { name: 'Các dòng không dùng được' })).toContainText('Dòng 3: thiếu chữ mặt 2')
  await dialog.getByRole('button', { name: 'Nhập 2 thẻ' }).click()
  await expect.poll(() => imported.length).toBe(1)
  expect(imported[0]?.p_deck).toBe('d1')
  expect(imported[0]?.p_cards.map((card) => card.first_text)).toEqual(['thanks', 'sorry'])
})

test('the media tab lists files, refuses a wrong type, uploads through the media function and R2 without asking for a source, and publishes a draft', async ({ page }) => {
  await openSignedIn(page, '/admin/content', { admin: true })
  await mockContent(page)
  const calls: { action: string; [key: string]: unknown }[] = []
  await mockMedia(page, calls)
  await page.getByRole('tab', { name: 'Media' }).click()
  await expect(adminList(page, 'Thư viện media')).toContainText('Âm thanh')
  await expect(adminList(page, 'Thư viện media')).toContainText('2.0 MB')
  await expect(adminList(page, 'Thư viện media')).toContainText('Bản nháp')
  await expect(adminList(page, 'Thư viện media')).toContainText('Đã xuất bản')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await page.getByRole('button', { name: 'Tải lên', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Tải tệp lên' })
  await expect(dialog.getByText(/video MP4, WebM tối đa 100 MB/)).toBeVisible()
  await dialog.getByLabel(/^Tệp/).setInputFiles({ name: 'a.gif', mimeType: 'image/gif', buffer: Buffer.from('GIF89a') })
  await expect(dialog.getByText('Loại tệp này không được phép.')).toBeVisible()
  await dialog.getByLabel(/^Tệp/).setInputFiles({ name: 'lesson 2.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('abc') })
  await expect(dialog.getByRole('textbox', { name: /Tên/ })).toHaveValue('lesson 2.mp3')
  await expect(dialog.getByRole('combobox', { name: /Nguồn/ })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Tải lên', exact: true }).click()
  // The browser asks the function, uploads to the URL it returned, then asks it to verify: no storage call goes anywhere else.
  await expect.poll(() => calls.map((call) => call.action)).toEqual(['upload-url', 'put-to-r2', 'complete-upload'])
  expect(calls[0]).toEqual({ action: 'upload-url', mimeType: 'audio/mpeg', size: 3, name: 'lesson 2.mp3' })
  expect(calls[1]).toMatchObject({ contentType: 'audio/mpeg' })
  expect(calls[2]).toEqual({ action: 'complete-upload', uploadId: 'u1' })

  calls.length = 0
  await chooseMenuItem(page, 'Thao tác với lesson 1.mp3', 'Xuất bản')
  await expect.poll(() => calls).toEqual([{ action: 'publish', id: 'm1' }])
})

/** The exam's file inputs are hidden behind their "Tải tệp" buttons; a test hands them a file directly. */
const fileInput = (page: Page, label: string) => page.locator(`input[type="file"][aria-label="${label}"]`)
const png = (name: string) => ({ name, mimeType: 'image/png', buffer: Buffer.from('png') })

test('exam authoring: an admin creates a TOPIK I listening exam with one audio file, adds a group with a <보기> and picture options, and publishes it with its files', async ({ page }) => {
  const backend = authoringBackend([])
  // A one-question frame keeps the exam short enough to finish here; the real frames come from the migration.
  backend.frames = [{ ...FRAMES[0]!, question_count: 1, max_score: 4, points: [4] }, ...FRAMES.slice(1)]
  await openSignedIn(page, '/admin/exams', { admin: true, mocks: async (p) => { await mockContent(p); await mockExamBuilder(p, backend, { media: true }) } })

  await page.getByRole('button', { name: 'Tạo đề' }).click()
  const create = page.getByRole('dialog', { name: 'Đề mới' })
  await expect(create.getByText('1 câu · 40 phút · 4 điểm')).toBeVisible()
  await expect(create.getByRole('button', { name: 'Một tệp', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await create.getByRole('textbox', { name: /^Tên đề/ }).fill('TOPIK I 듣기 · đề luyện 2')
  await create.getByRole('textbox', { name: /^Mã đề/ }).fill('topik-i-nghe-2')
  await create.getByRole('button', { name: 'Tạo bản nháp' }).click()
  await expect(page).toHaveURL(/\/admin\/exams\/e10$/)
  expect(backend.calls.find((call) => call.name === 'fc_exams_create_exam')?.body).toEqual({ p_title: 'TOPIK I 듣기 · đề luyện 2', p_code: 'topik-i-nghe-2', p_blueprint_id: 'b1', p_audio_mode: 'single', p_personal: false })
  await expect(page.getByText('TOPIK I (paper) · Nghe · 1 câu · 40 phút')).toBeVisible()

  // The exam's one audio file, uploaded where it is used.
  await fileInput(page, 'Âm thanh của đề').setInputFiles({ name: 'de-2.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('mp3') })
  await expect(page.getByText('de-2.mp3')).toBeVisible()
  expect(backend.calls.find((call) => call.name === 'fc_exams_update_exam')?.body).toMatchObject({ p_audio_mode: 'single', p_audio_media_id: 'f1' })

  // A group with a <보기>, picture options and its start in the exam's file.
  await page.getByRole('button', { name: 'Thêm nhóm câu' }).click()
  const group = page.getByRole('dialog', { name: 'Nhóm câu mới' })
  await group.getByRole('textbox', { name: 'Câu dẫn (※)' }).fill('※ [1] 다음을 듣고 <보기>와 같이 알맞은 그림을 고르십시오.')
  await group.getByRole('button', { name: 'Thêm <보기>' }).click()
  await group.getByRole('textbox', { name: 'Phần mẫu của <보기>' }).fill('가: 이것은 무엇입니까?')
  await group.getByRole('textbox', { name: 'Lựa chọn mẫu 1' }).fill('사과')
  await group.getByRole('radio', { name: 'Lựa chọn mẫu 1 là đáp án đúng' }).check()
  await group.getByRole('radiogroup', { name: 'Lựa chọn là' }).getByRole('radio', { name: 'Tranh', exact: true }).check()
  await expect(group.getByText('Âm thanh của nhóm')).toHaveCount(0)
  await group.getByRole('textbox', { name: /^Mốc bắt đầu/ }).fill('0:35')
  await group.getByRole('button', { name: 'Lưu' }).click()
  await expect(group).toBeHidden()
  expect(backend.calls.find((call) => call.name === 'fc_exams_save_group')?.body).toMatchObject({
    p_exam: 'e10', p_id: null,
    p_group: { option_kind: 'image', audio_start_ms: 35000, example: { stem: '가: 이것은 무엇입니까?', options: ['사과'], answer: 1 } },
  })

  // Its question: the points come from the frame, every option a picture.
  const card = page.getByRole('listitem', { name: 'Nhóm mới · từ câu 1' })
  await expect(card).toContainText('Tranh · 1 cột · <보기> · Bắt đầu 0:35')
  // The pointer rests where "Lưu" was, over the toast stack at the bottom of the phone: a hovered toast expands, stops its timer
  // and covers the button below. Move the pointer off it, as a finger lifting from the screen does.
  await page.mouse.move(0, 0)
  await card.getByRole('button', { name: /^Thêm câu/ }).click()
  const question = page.getByRole('dialog', { name: 'Câu 1' })
  await expect(question.getByRole('spinbutton', { name: /^Điểm/ })).toHaveValue('4')
  await question.getByRole('textbox', { name: /^Nội dung câu/ }).fill('남자가 산 것을 고르십시오.')
  // Four pictures from one file dialog land on options 1–4 by file name; one is then replaced on its own.
  await fileInput(page, 'Chọn nhiều tranh một lần').setInputFiles([png('tranh-3.png'), png('tranh-1.png'), png('tranh-4.png'), png('tranh-2.png')])
  for (const index of [1, 2, 3, 4]) {
    await question.getByRole('textbox', { name: `Mô tả tranh ${index} (cho trình đọc màn hình)` }).fill(`그림 ${index}`)
    await expect(question.getByRole('group', { name: `Tranh của lựa chọn ${index}` })).toContainText(`tranh-${index}.png`)
  }
  await fileInput(page, 'Tranh của lựa chọn 2').setInputFiles(png('tranh-2b.png'))
  await expect(question.getByRole('group', { name: 'Tranh của lựa chọn 2' })).toContainText('tranh-2b.png')
  await question.getByRole('radio', { name: 'Lựa chọn 2 là đáp án đúng' }).check()
  await question.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(question).toBeHidden()
  await expect(page.getByRole('listitem', { name: 'Câu 1' })).toContainText('남자가 산 것을 고르십시오.')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  // Complete: publishing sends the draft files to the public bucket first, then makes the version.
  await page.getByRole('button', { name: 'Xuất bản phiên bản 1' }).click()
  await page.getByRole('alertdialog', { name: 'Xuất bản phiên bản 1?' }).getByRole('button', { name: 'Xuất bản phiên bản 1' }).click()
  await expect(page.getByText(/Đề đang phát hành nên không sửa được/)).toBeVisible()
  const order = backend.calls.filter((call) => call.name === 'media:publish' || call.name === 'fc_exams_publish_exam').map((call) => (call.name === 'media:publish' ? String(call.body.id) : call.name))
  expect(order).toEqual(['f1', 'f2', 'f6', 'f4', 'f5', 'fc_exams_publish_exam'])
})

test('exam authoring: a reading exam asks for no audio, and its groups take a passage', async ({ page }) => {
  const backend = authoringBackend([])
  await openSignedIn(page, '/admin/exams', { admin: true, mocks: async (p) => { await mockContent(p); await mockExamBuilder(p, backend) } })
  await page.getByRole('button', { name: 'Tạo đề' }).click()
  const create = page.getByRole('dialog', { name: 'Đề mới' })
  await create.getByRole('group', { name: 'Kỹ năng' }).getByRole('button', { name: 'Đọc' }).click()
  await expect(create.getByText('40 câu · 60 phút · 100 điểm')).toBeVisible()
  await expect(create.getByText('Âm thanh', { exact: true })).toHaveCount(0)
  await create.getByRole('textbox', { name: /^Tên đề/ }).fill('TOPIK I 읽기')
  await create.getByRole('textbox', { name: /^Mã đề/ }).fill('topik-i-doc')
  await create.getByRole('button', { name: 'Tạo bản nháp' }).click()
  await expect(page).toHaveURL(/\/admin\/exams\/e10$/)
  expect(backend.calls.find((call) => call.name === 'fc_exams_create_exam')?.body).toMatchObject({ p_blueprint_id: 'b2', p_audio_mode: null })
  await expect(page.getByText('TOPIK I (paper) · Đọc · 40 câu · 60 phút')).toBeVisible()
  await expect(page.getByText('Âm thanh của đề')).toHaveCount(0)
  await page.getByRole('button', { name: 'Thêm nhóm câu' }).click()
  const group = page.getByRole('dialog', { name: 'Nhóm câu mới' })
  await expect(group.getByRole('textbox', { name: /^Bài đọc dùng chung/ })).toBeVisible()
  await expect(group.getByText(/Mốc bắt đầu|Âm thanh của nhóm|Lời thoại/)).toHaveCount(0)

  // What is underlined in the editor is saved as the exam's plain text and shown underlined again on the card.
  const typeUnderlined = async (before: string, underlined: string, after: string) => {
    await page.keyboard.type(before)
    await page.keyboard.press('ControlOrMeta+u')
    await page.keyboard.type(underlined)
    await page.keyboard.press('ControlOrMeta+u')
    await page.keyboard.type(after)
  }
  await group.getByRole('textbox', { name: /^Câu dẫn/ }).click()
  await typeUnderlined('※ [1～2] 다음을 읽고 ', '알맞은', ' 것을 고르십시오.')
  await group.getByRole('textbox', { name: /^Bài đọc dùng chung/ }).click()
  await typeUnderlined('도시의 도로는 ', '아스팔트로', ' 뒤덮여 있다.')
  await group.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(group).toBeHidden()
  expect(backend.calls.find((call) => call.name === 'fc_exams_save_group')?.body).toMatchObject({
    p_group: { instruction: '※ [1～2] 다음을 읽고 __알맞은__ 것을 고르십시오.', body: '도시의 도로는 __아스팔트로__ 뒤덮여 있다.' },
  })
  const card = page.getByRole('list', { name: 'Các nhóm câu' }).getByRole('listitem').first()
  await expect(card.locator('u', { hasText: '알맞은' })).toBeVisible()
  await expect(card.locator('u', { hasText: '아스팔트로' })).toBeVisible()
  await expect(card).not.toContainText('__')
})

test('exam authoring: an exam opens with what blocks it, each line leads to its group, groups move and go, and the review shows the answers', async ({ page }) => {
  const backend = authoringBackend()
  await openSignedIn(page, '/admin', { admin: true })
  await mockContent(page)
  await mockExamBuilder(page, backend)
  await (await navLink(page, 'Đề thi')).click()
  await adminList(page, 'Đề thi').getByRole('link', { name: /Đề luyện TOPIK I số 1/ }).click()
  await expect(page).toHaveURL(/\/admin\/exams\/e1$/)

  // The draft audio file is published with the exam, so it is not listed as blocking.
  const blocked = page.getByRole('region', { name: 'Chưa xuất bản được · 3 việc' })
  await expect(blocked.getByRole('button')).toHaveText(['Nghe: còn trống câu 4–30', 'Chưa có đáp án · câu 2', 'Lựa chọn còn thiếu tranh · câu 3'])
  await expect(page.getByRole('listitem', { name: 'Câu 1–2' })).toContainText('Thiếu đáp án')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await blocked.getByRole('button', { name: 'Lựa chọn còn thiếu tranh · câu 3' }).click()
  await expect(page.locator('#exam-group-2')).toBeFocused()

  await chooseMenuItem(page, 'Thao tác với nhóm câu 1–2', 'Đưa xuống')
  await expect.poll(() => backend.calls.filter((call) => call.name === 'fc_exams_move_group').map((call) => call.body)).toEqual([{ p_exam: 'e1', p_id: 'g1', p_delta: 1 }])
  await expect(page.getByRole('list', { name: 'Các nhóm câu' }).getByRole('listitem').first()).toHaveAccessibleName('Câu 1')

  // A group that belongs above one already entered is inserted there, not appended.
  await chooseMenuItem(page, 'Thao tác với nhóm câu 1', 'Chèn nhóm phía trên')
  const inserted = page.getByRole('dialog', { name: 'Nhóm mới trên nhóm câu 1' })
  await inserted.getByRole('textbox', { name: 'Câu dẫn (※)' }).fill('※ [1] 다음을 듣고 물음에 답하십시오.')
  await inserted.getByRole('button', { name: 'Lưu' }).click()
  await expect(inserted).toBeHidden()
  expect(backend.calls.find((call) => call.name === 'fc_exams_save_group_at')?.body).toMatchObject({ p_exam: 'e1', p_position: 1 })
  await expect(page.getByRole('list', { name: 'Các nhóm câu' }).getByRole('listitem').first()).toHaveAccessibleName('Nhóm mới · từ câu 1')
  await chooseMenuItem(page, 'Thao tác với nhóm mới từ câu 1', 'Xoá nhóm')
  await page.getByRole('alertdialog', { name: 'Xoá nhóm mới từ câu 1?' }).getByRole('button', { name: 'Xoá nhóm' }).click()

  await chooseMenuItem(page, 'Thao tác với nhóm câu 1', 'Xoá nhóm')
  await page.getByRole('alertdialog', { name: 'Xoá nhóm câu 1?' }).getByRole('button', { name: 'Xoá nhóm' }).click()
  await expect(page.getByRole('list', { name: 'Các nhóm câu' }).getByRole('listitem').first()).toHaveAccessibleName('Câu 1–2')
  expect(backend.calls.filter((call) => call.name === 'fc_exams_delete_group').at(-1)?.body).toEqual({ p_exam: 'e1', p_id: 'g2' })

  await chooseMenuItem(page, 'Quản lý đề', 'Xem lại đề')
  await expect(page).toHaveURL(/\/admin\/exams\/e1\/review$/)
  await expect(page.getByRole('article', { name: 'Câu 3–4' })).toContainText('Đáp án chấp nhận: 10시 · 열 시')
  await expect(page.getByRole('article', { name: 'Câu 1–2' })).toContainText('Lời giải: Người nói trả tiền ở quầy.')
  await expect(page.getByRole('button', { name: 'Nghe đoạn âm thanh' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('exam authoring: a ※ line naming more questions than its group holds offers the blank ones in one go', async ({ page }) => {
  const backend = authoringBackend()
  await openSignedIn(page, '/admin/exams/e1', { admin: true, mocks: async (p) => { await mockContent(p); await mockExamBuilder(p, backend) } })
  await page.getByRole('button', { name: 'Thêm nhóm câu' }).click()
  const dialog = page.getByRole('dialog', { name: 'Nhóm câu mới' })
  await dialog.getByRole('textbox', { name: 'Câu dẫn (※)' }).fill('※ [4～6] 다음을 듣고 물음에 맞는 대답을 고르십시오.')
  await dialog.getByRole('button', { name: 'Lưu' }).click()
  const card = page.getByRole('listitem', { name: 'Nhóm mới · từ câu 4' })
  await expect(card).toContainText('Dòng ※ ghi câu 4–6; nhóm chưa có câu nào.')
  await card.getByRole('button', { name: 'Thêm 3 câu trống' }).click()
  const filled = page.getByRole('listitem', { name: 'Câu 4–6' })
  await expect(filled).not.toContainText('Dòng ※ ghi')
  expect(backend.calls.find((call) => call.name === 'fc_exams_add_blank_questions')?.body).toMatchObject({ p_exam: 'e1', p_count: 3, p_options: 4 })
  await expect(filled.getByRole('button', { name: /^4\./ })).toContainText('Thiếu đáp án · lựa chọn')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('a build older than the server (an RPC it calls is gone) blocks with a notice that reloads into the new build', async ({ page }) => {
  await openSignedIn(page, '/admin', { admin: true })
  await page.route(/supabase\.co\/rest\/v1\/rpc\/fc_exams_list_exams/, (route) =>
    route.fulfill({ status: 404, json: { code: 'PGRST202', message: 'Could not find the function public.fc_exams_list_exams without parameters in the schema cache' } }),
  )
  await (await navLink(page, 'Đề thi')).click()
  const notice = page.getByRole('alertdialog', { name: 'Ứng dụng vừa được cập nhật' })
  await expect(notice).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(notice).toBeVisible()
  await page.unroute(/fc_exams_list_exams/)
  await notice.getByRole('button', { name: 'Tải lại ngay' }).click()
  await expect(notice).toBeHidden()
})

test('the settings page lists flags and numbers, and a number is saved only when valid', async ({ page }) => {
  await openSignedIn(page, '/admin', { admin: true })
  await mockSettings(page)
  await (await navLink(page, 'Cấu hình')).click()
  await expect(page).toHaveURL(/\/admin\/settings$/)
  await expect(page.getByRole('switch', { name: 'feature.sample' })).toBeVisible()
  const box = page.getByRole('textbox', { name: 'limits.client_log_retention_days' })
  await expect(page.getByRole('button', { name: 'Lưu' })).toBeDisabled()
  await box.fill('abc')
  await expect(page.getByText('Giá trị không hợp lệ')).toBeVisible()
  await box.fill('14')
  await expect(page.getByRole('button', { name: 'Lưu' })).toBeEnabled()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})

test('the audit page lists who changed which role and narrows to one account', async ({ page }) => {
  await openSignedIn(page, '/admin', { admin: true })
  await mockAuditLogs(page, [auditLogRow(), auditLogRow({ id: 2, action: 'role.revoked', before: { role: 'editor' }, after: null })])
  await (await navLink(page, 'Lịch sử thao tác')).click()
  await expect(page).toHaveURL(/\/admin\/audit$/)
  await expect(page.getByText('Cấp vai trò editor')).toBeVisible()
  await expect(page.getByText('Thu hồi vai trò editor')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.getByRole('button', { name: 'Tài khoản bbbbbbbb' }).first().click()
  await expect(page.getByRole('button', { name: 'Bỏ lọc tài khoản bbbbbbbb' })).toBeVisible()
})

test('the users page lists accounts, opens one, and its menu asks for a reason before deactivating', async ({ page }) => {
  await openSignedIn(page, '/admin', { admin: true })
  await mockUsers(page, [userRow({ roles: ['editor'] })])
  await (await navLink(page, 'Người dùng')).click()
  await expect(page).toHaveURL(/\/admin\/users$/)
  await expect(page.getByText('learner@example.com')).toBeVisible()
  await expect(page.getByText('Biên tập viên')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await page.getByRole('link', { name: /learner@example.com/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'learner@example.com' })).toBeVisible()
  await chooseMenuItem(page, 'Quản lý tài khoản', 'Vô hiệu hoá tài khoản')
  const dialog = page.getByRole('alertdialog', { name: 'Vô hiệu hoá tài khoản?' })
  await expect(dialog.getByRole('button', { name: 'Vô hiệu hoá' })).toBeDisabled()
  await dialog.getByRole('textbox', { name: /Lý do/ }).fill('spam')
  await expect(dialog.getByRole('button', { name: 'Vô hiệu hoá' })).toBeEnabled()
})

test('organizations: the list shows owners and who has none; creating one asks for an existing account by e-mail (UI-013)', async ({ page }) => {
  let calls: OrgCalls | undefined
  await openSignedIn(page, '/admin/organizations', { admin: true, mocks: async (p) => void (calls = await mockOrganizations(p)) })
  await expect(page.getByText('3 trung tâm', { exact: true })).toBeVisible()
  await expect(page.getByText(/Nguyễn Thị Lan/)).toBeVisible()
  await expect(page.getByText('Không có hiệu trưởng hoạt động')).toBeVisible()
  await expect(page.getByText('Đình chỉ', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await page.getByRole('button', { name: 'Tạo trung tâm' }).click()
  const dialog = page.getByRole('dialog', { name: 'Tạo trung tâm' })
  await dialog.getByRole('button', { name: 'Tạo', exact: true }).click()
  await expect(dialog.getByText('Nhập tên trung tâm.')).toBeVisible()
  await dialog.getByRole('textbox', { name: /Tên trung tâm/ }).fill('Trung tâm Mới')
  await dialog.getByRole('textbox', { name: /E-mail của hiệu trưởng/ }).fill('nobody@example.vn')
  await dialog.getByRole('button', { name: 'Tạo', exact: true }).click()
  await expect(dialog.getByText('Không có tài khoản nào dùng e-mail này.')).toBeVisible()
  await dialog.getByRole('textbox', { name: /E-mail của hiệu trưởng/ }).fill(' lan@example.vn ')
  await dialog.getByRole('button', { name: 'Tạo', exact: true }).click()
  await expect(page).toHaveURL(/\/admin\/organizations\/aaaaaaaa-0000-4000-8000-000000000009$/)
  expect(calls?.created).toEqual([{ p_name: 'Trung tâm Mới', p_owner_email: 'lan@example.vn' }])
})

test('organizations: one opens with members, classes and exams behind a switch; the menu changes the owner and suspends after asking (UI-013)', async ({ page }) => {
  let calls: OrgCalls | undefined
  await openSignedIn(page, `/admin/organizations/${ORG_ID}`, { admin: true, mocks: async (p) => void (calls = await mockOrganizations(p)) })
  await expect(page.getByRole('heading', { level: 1, name: 'Trung tâm Hàn ngữ Cầu Giấy' })).toBeVisible()
  await expect(page.getByText('Lần xem này đã ghi vào nhật ký')).toBeVisible()
  const members = page.getByRole('list', { name: 'Thành viên' })
  await expect(members.getByText('Hiệu trưởng', { exact: true })).toBeVisible()
  // A member's role, rights and suspension are badges and words on their row.
  const teacher = members.getByRole('listitem').filter({ hasText: 'tạo lớp' })
  await expect(teacher).toContainText('Giáo viên')
  await expect(teacher).toContainText('xem kho đề')
  await expect(members.getByRole('listitem').filter({ hasText: 'Đình chỉ' })).toContainText('Giáo viên')
  await expect(members.getByText('tung@example.vn')).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await page.getByRole('tab', { name: /^Lớp/ }).click()
  await expect(page.getByRole('list', { name: 'Lớp' }).getByText('18 học viên · 2 bài giao')).toBeVisible()
  await page.getByRole('tab', { name: /^Đề/ }).click()
  await expect(page.getByRole('list', { name: 'Đề' }).getByText('Đề thi thử tháng 11')).toBeVisible()

  await chooseMenuItem(page, 'Quản lý trung tâm', 'Đổi hiệu trưởng')
  const transfer = page.getByRole('dialog', { name: 'Đổi hiệu trưởng', exact: true })
  await transfer.getByRole('textbox', { name: /E-mail của hiệu trưởng/ }).fill('ha@example.vn')
  await transfer.getByRole('button', { name: 'Đổi', exact: true }).click()
  await expect(transfer).toHaveCount(0)
  expect(calls?.transferred).toEqual([{ p_org: ORG_ID, p_owner_email: 'ha@example.vn' }])

  await chooseMenuItem(page, 'Quản lý trung tâm', 'Đình chỉ trung tâm')
  const confirm = page.getByRole('alertdialog').or(page.getByRole('dialog', { name: /Đình chỉ/ }))
  await confirm.getByRole('button', { name: 'Đình chỉ', exact: true }).click()
  await expect.poll(() => calls?.status).toEqual([{ p_org: ORG_ID, p_status: 'suspended' }])
})

test('organizations: an unknown one says so (UI-013)', async ({ page }) => {
  await openSignedIn(page, '/admin/organizations/aaaaaaaa-0000-4000-8000-0000000000ff', { admin: true, mocks: async (p) => void (await mockOrganizations(p)) })
  await expect(page.getByText('Không tìm thấy trung tâm này.')).toBeVisible()
})

test('a user who is not an admin has no admin section, no dialog, and is sent away from /admin', async ({ page }) => {
  await openSignedIn(page, '/settings/account')
  await expect(page.getByRole('heading', { level: 1, name: 'Tài khoản' })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Mở trang quản trị/ })).toHaveCount(0)

  await page.goto('/admin')
  await expect(page).toHaveURL(/\/study$/)
  await page.goto('/')
  await expect(page).toHaveURL(/\/study$/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('on a phone the whole admin menu opens from the top bar (explorations/admin-shell, owner 2026-11-15)', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'The top bar exists only on a phone')
  await openSignedIn(page, '/admin', { admin: true })
  await expect(page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

  await page.getByRole('button', { name: 'Mở menu quản trị' }).click()
  const menu = page.getByRole('dialog').getByRole('navigation', { name: 'Điều hướng chính' })
  for (const name of ['Tổng quan', 'Người dùng', 'Học liệu', 'Nhật ký lỗi', 'Lịch sử thao tác', 'Cấu hình', 'Về trang học']) await expect(menu.getByRole('link', { name, exact: true })).toBeVisible()
  await expect(menu.getByRole('link', { name: 'Tổng quan', exact: true })).toHaveAttribute('aria-current', 'page')
  await menu.getByRole('link', { name: 'Cấu hình' }).click()
  await expect(page).toHaveURL(/\/admin\/settings$/)
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('exam report: totals per version and the share of right answers per question, no learner named', async ({ page }) => {
  await openSignedIn(page, '/admin/exams/e1/report', { admin: true, mocks: async (p) => { await mockExamBuilder(p); await mockExamReport(p) } })
  await expect(page.getByRole('heading', { level: 1, name: 'Báo cáo: Đề luyện TOPIK I số 1' })).toBeVisible()
  const live = page.getByRole('region', { name: 'Phiên bản 2' })
  await expect(live).toContainText('Đang phát hành')
  await expect(live).toContainText('Lượt thi6')
  await expect(live).toContainText('Điểm TB3,6')
  const rows = live.getByRole('listitem')
  await expect(rows).toHaveText([/^Câu 1\D.*100% · 5\/5$/, /^Câu 2\D.*25% · 1\/4\s*khó$/, /^Câu 10\D.*60% · 3\/5$/])
  await expect(live).toContainText('tính trên 4 bài thi thử; 1 lượt luyện tập không tính điểm')
  await expect(page.getByRole('region', { name: 'Phiên bản 1' })).toContainText('Chưa có bài nộp nào.')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
})
