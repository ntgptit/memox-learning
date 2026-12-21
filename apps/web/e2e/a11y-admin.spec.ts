import { expect, test } from '@playwright/test'

import { mockExamBackend } from './exam-fixture.js'
import { mockOrganizations, ORG_ID } from './org-fixture.js'

import { adminList, auditLogRow, chooseMenuItem, clientLogRow, describeEachColorScheme, expectNoViolations, mockAuditLogs, mockClientLogs, mockContent, mockCuratedDecks, mockDashboard, mockExamBuilder, mockExamReport, mockMedia, mockSettings, mockUsers, navLink, openSignedIn, userRow } from './support.js'

// WBS 6.6: automated WCAG 2.1 AA checks (axe), light and dark. Axe finds what can be found mechanically;
// keyboard and screen-reader flows are covered by the other specs and need a manual pass before release.
// The admin site: dashboard, logs, audit, users, settings, content, curated decks, media and exam authoring.

describeEachColorScheme(() => {
  test('admin dashboard', async ({ page }) => {
    await openSignedIn(page, '/admin', { admin: true, mocks: mockDashboard })
    await expect(page.getByRole('figure', { name: 'Người học hoạt động mỗi ngày' })).toBeVisible()
    await expectNoViolations(page, 'admin dashboard')
  })

  test('admin page', async ({ page }) => {
    await openSignedIn(page, '/admin/logs', { admin: true, mocks: (p) => mockClientLogs(p, [clientLogRow(), clientLogRow({ id: '22222222-2222-4222-8222-222222222222', device: 'Android|Chrome' })]) })
    await expect(page.getByRole('link', { name: /learner@example\.com/ })).toBeVisible()
    await expectNoViolations(page, 'admin log accounts')
    await page.getByRole('link', { name: /learner@example\.com/ }).click()
    await expect(page.getByText('PowerSync connect failed').first()).toBeVisible()
    await expectNoViolations(page, 'admin logs of one account')
  })

  test('admin audit page', async ({ page }) => {
    await openSignedIn(page, '/admin/audit', { admin: true })
    await mockAuditLogs(page, [auditLogRow()])
    await page.getByRole('button', { name: 'Tải lại' }).click()
    await expect(page.getByText('Cấp vai trò editor')).toBeVisible()
    await expectNoViolations(page, 'admin audit page')
  })

  test('admin users pages', async ({ page }) => {
    await openSignedIn(page, '/admin/users', { admin: true })
    await mockUsers(page, [userRow({ roles: ['editor'] })])
    // Enter in the search reads the list again, now with the mocked rows.
    await page.getByRole('textbox', { name: 'Tìm theo e-mail hoặc tên' }).press('Enter')
    await expect(page.getByText('learner@example.com')).toBeVisible()
    await expectNoViolations(page, 'admin users list')
    await page.getByRole('link', { name: /learner@example.com/ }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'learner@example.com' })).toBeVisible()
    await expectNoViolations(page, 'admin user detail')
  })

  test('admin organizations pages', async ({ page }) => {
    await openSignedIn(page, '/admin/organizations', { admin: true, mocks: async (p) => void (await mockOrganizations(p)) })
    await expect(page.getByText(/Nguyễn Thị Lan/)).toBeVisible()
    await expectNoViolations(page, 'admin organizations list')
    await page.getByRole('link', { name: /Cầu Giấy/ }).click()
    await expect(page).toHaveURL(new RegExp(ORG_ID))
    await expect(page.getByText('Lần xem này đã ghi vào nhật ký')).toBeVisible()
    await expectNoViolations(page, 'admin organization detail')
  })

  test('admin settings page', async ({ page }) => {
    await openSignedIn(page, '/admin/settings', { admin: true })
    await mockSettings(page)
    await (await navLink(page, 'Tổng quan')).click()
    await (await navLink(page, 'Cấu hình')).click()
    await expect(page.getByRole('switch', { name: 'feature.sample' })).toBeVisible()
    await expectNoViolations(page, 'admin settings page')
  })

  test('admin content page', async ({ page }) => {
    await openSignedIn(page, '/admin', { admin: true })
    await mockContent(page)
    await (await navLink(page, 'Học liệu')).click()
    await page.getByRole('tab', { name: 'Phân loại' }).click()
    await expect(adminList(page, 'Kỳ thi')).toBeVisible()
    await expectNoViolations(page, 'admin content page')
    await page.getByRole('button', { name: 'Thêm thẻ' }).click()
    await expect(page.getByRole('dialog', { name: 'Thẻ phân loại mới' })).toBeVisible()
    await expectNoViolations(page, 'admin tag dialog')
  })

  test('admin curated decks', async ({ page }) => {
    await openSignedIn(page, '/admin', { admin: true })
    await mockContent(page)
    await mockCuratedDecks(page)
    await (await navLink(page, 'Học liệu')).click()
    await expect(adminList(page, 'Bộ thẻ mẫu')).toBeVisible()
    await expectNoViolations(page, 'admin curated decks list')
    await page.getByRole('link', { name: /Greetings/ }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Greetings' })).toBeVisible()
    await expectNoViolations(page, 'admin curated deck detail')
    await page.getByRole('button', { name: 'Thêm thẻ' }).click()
    await expect(page.getByRole('dialog', { name: 'Thẻ mới' })).toBeVisible()
    await expectNoViolations(page, 'admin card dialog')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Quản lý bộ thẻ mẫu' }).click()
    await page.getByRole('menuitem', { name: 'Nhập từ tệp' }).or(page.getByRole('dialog').getByRole('button', { name: 'Nhập từ tệp' })).click()
    const importDialog = page.getByRole('dialog', { name: 'Nhập thẻ từ tệp' })
    await importDialog.locator('input[type="file"]').setInputFiles({ name: 'words.csv', mimeType: 'text/csv', buffer: Buffer.from('word,meaning\nthanks,cảm ơn\nlonely,\n') })
    await expect(importDialog.getByText('1 thẻ hợp lệ · 1 dòng lỗi')).toBeVisible()
    await expectNoViolations(page, 'admin import dialog')
  })

  test('admin media tab', async ({ page }) => {
    await openSignedIn(page, '/admin/content', { admin: true })
    await mockContent(page)
    await mockMedia(page)
    await page.getByRole('tab', { name: 'Media' }).click()
    await expect(adminList(page, 'Thư viện media')).toBeVisible()
    await expectNoViolations(page, 'admin media tab')
    await page.getByRole('button', { name: 'Tải lên', exact: true }).click()
    await expect(page.getByRole('dialog', { name: 'Tải tệp lên' })).toBeVisible()
    await expectNoViolations(page, 'admin upload dialog')
  })

  test('admin exam authoring: the list, a new exam, the authoring screen and its dialogs', async ({ page }) => {
    await openSignedIn(page, '/admin', { admin: true })
    await mockContent(page)
    await mockExamBuilder(page)
    await (await navLink(page, 'Đề thi')).click()
    await expect(adminList(page, 'Đề thi')).toBeVisible()
    await expectNoViolations(page, 'admin exams list')
    await page.getByRole('button', { name: 'Tạo đề' }).click()
    await expect(page.getByRole('dialog', { name: 'Đề mới' }).getByText('30 câu · 40 phút · 100 điểm')).toBeVisible()
    await expectNoViolations(page, 'admin new exam dialog')
    await page.keyboard.press('Escape')
    await page.getByRole('link', { name: /Đề luyện TOPIK I số 1/ }).click()
    await expect(page.getByRole('region', { name: /Chưa xuất bản được/ })).toBeVisible()
    await expectNoViolations(page, 'admin exam authoring')
    await chooseMenuItem(page, 'Thao tác với nhóm câu 1–2', 'Sửa nhóm')
    await expect(page.getByRole('dialog', { name: 'Sửa nhóm câu 1–2' })).toBeVisible()
    await expectNoViolations(page, 'admin group dialog')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: /^3\. / }).click()
    await expect(page.getByRole('dialog', { name: 'Sửa câu 3' })).toBeVisible()
    await expectNoViolations(page, 'admin question dialog')
    await page.keyboard.press('Escape')
    await chooseMenuItem(page, 'Quản lý đề', 'Xem lại đề')
    await expect(page.getByRole('article', { name: 'Câu 1–2' })).toBeVisible()
    await expectNoViolations(page, 'admin exam review')
    await mockExamReport(page)
    await page.goto('/admin/exams/e1/report')
    await expect(page.getByRole('region', { name: 'Phiên bản 2' })).toBeVisible()
    await expectNoViolations(page, 'admin exam report')
  })

  test('admin exam trials: the list and a trial being taken', async ({ page }) => {
    await openSignedIn(page, '/admin/exams/e1/trials', {
      admin: true,
      mocks: async (mocked) => {
        await mockExamBuilder(mocked)
        await mockExamBackend(mocked, { open: false })
      },
    })
    await expect(page.getByText('Bạn chưa thử đề này.')).toBeVisible()
    await expectNoViolations(page, 'admin exam trials')
    await page.getByRole('button', { name: 'Bắt đầu thi thử' }).click()
    await page.getByRole('dialog', { name: 'Làm bài' }).getByRole('button', { name: 'Bắt đầu' }).click()
    await expect(page.getByText('Lượt thử · Luyện tập · Nghe')).toBeVisible()
    await expectNoViolations(page, 'admin exam trial attempt')
  })
})
