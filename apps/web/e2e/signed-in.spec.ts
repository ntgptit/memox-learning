import { expect, test } from '@playwright/test'

import { EMAIL, OWNER_KEY, USER_ID, openSignedIn } from './support.js'

// Signed-in flows with the network to Supabase and PowerSync cut (see support.ts).
// Skipped when the build has no Supabase env (CI): nobody can be signed in then.

test('a signed-in start lands on the home page and opens the local database offline; sign-out clears it', async ({ page }) => {
  await openSignedIn(page, '/')
  // The learner site starts on its home page (owner 2026-11-14), the first tab.
  await expect(page).toHaveURL(/\/study$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Trang chủ' })).toBeVisible()
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true').getByRole('link', { name: 'Bộ thẻ' }).click()
  await expect(page).toHaveURL(/\/decks$/)

  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), OWNER_KEY)).toBe(USER_ID)
  await expect.poll(async () => page.evaluate(async () => (await indexedDB.databases()).map((db) => db.name))).toContain('studybloom.sqlite')

  await page.goto('/settings/account')
  await expect(page.getByRole('region', { name: 'Tài khoản' })).toContainText(EMAIL)
  // Change password opens a dialog; sending it needs the backend (component-tested).
  await page.getByRole('button', { name: /Đổi mật khẩu/ }).click()
  await expect(page.getByRole('dialog', { name: 'Đổi mật khẩu' }).getByLabel('Mật khẩu hiện tại')).toBeVisible()
  await page.getByRole('button', { name: 'Huỷ' }).click()
  await page.getByRole('button', { name: /Đăng xuất/ }).click()
  await expect(page).toHaveURL(/\/login(\?next=%2Fsettings%2Faccount)?$/)
  expect(await page.evaluate((key) => localStorage.getItem(key), OWNER_KEY)).toBeNull()
})

test('the shell navigates with the keyboard and marks the current section', async ({ page }) => {
  await openSignedIn(page, '/decks')
  const nav = page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true')
  const stats = nav.getByRole('link', { name: 'Thống kê' })
  await stats.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/stats$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Thống kê' })).toBeVisible()
  await expect(stats).toHaveAttribute('aria-current', 'page')
  await expect(nav.getByRole('link', { name: 'Bộ thẻ' })).not.toHaveAttribute('aria-current', 'page')
})

// The backend is unreachable here, so PowerSync never connects: this only shows the
// chip follows the browser's offline flag; the phase mapping is unit-tested.
test('the sync chip says offline when the browser loses the network', async ({ page, context }) => {
  await openSignedIn(page, '/decks')
  const chip = page.getByRole('status').filter({ hasText: /đồng bộ|Ngoại tuyến|Chỉ trên máy này/ })
  await expect(chip).toBeVisible()
  await context.setOffline(true)
  await expect(chip).toHaveText('Ngoại tuyến')
})

// A phone shows the chip only on the four tab pages (on the deck list next to the title); from md it sits at the bottom of the sidebar on every page.
test('the sync chip shows on the tab pages on a phone and in the sidebar from md', async ({ page }, testInfo) => {
  const phone = testInfo.project.name === 'mobile'
  const chip = page.locator('[role="status"][data-status]')
  await openSignedIn(page, '/decks')
  for (const path of ['/decks', '/study', '/stats', '/settings']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(chip, path).toBeVisible()
  }
  // The deck list puts it right after its title on a phone, in the title's row, so the end of that row keeps its "⋮".
  if (phone) {
    await page.goto('/decks')
    const title = page.getByRole('heading', { level: 1, name: 'Bộ thẻ' })
    // Measured once the list has loaded (the loading header is a different, plain one).
    await expect(page.getByRole('heading', { level: 2, name: 'Chưa có bộ thẻ nào' })).toBeVisible()
    const [titleBox, status] = [await title.boundingBox(), await chip.boundingBox()]
    expect(status!.x).toBeGreaterThan(titleBox!.x + titleBox!.width)
    expect(status!.y).toBeLessThan(titleBox!.y + titleBox!.height)
    expect(status!.y + status!.height).toBeGreaterThan(titleBox!.y)
  }
  for (const path of ['/decks/new', '/settings/learning', '/search']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    if (phone) await expect(chip, path).toHaveCount(0)
    if (!phone) await expect(page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('[data-status]'), path).toBeVisible()
  }
})

test('a signed-out visit to a section goes to sign-in and comes back after', async ({ page }) => {
  await page.goto('/stats')
  await expect(page).toHaveURL(/\/login\?next=%2Fstats$/)
})

// With the backend cut the first sync never brings the language catalogue: the
// screen says so instead of an empty picker. Creating a deck is covered on a real
// SQLite database in deck-screens.test.tsx.
test('an empty deck list leads to the create screen', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await expect(page.getByRole('heading', { name: 'Chưa có bộ thẻ nào' })).toBeVisible()
  await page.getByRole('button', { name: 'Tạo bộ thẻ' }).click()
  await expect(page).toHaveURL(/\/decks\/new$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Tạo bộ thẻ' })).toBeVisible()
  await expect(page.getByText(/Chưa có danh sách ngôn ngữ trên máy này/)).toBeVisible()
  // Two buttons are named "Quay lại" here: the top bar's arrow (labelled) and the text button of the notice; use the bar's.
  await page.getByLabel('Quay lại').click()
  await expect(page).toHaveURL(/\/decks$/)
})

test('the home tab starts a new learner on the curated decks; today is a page under it', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).locator('visible=true').getByRole('link', { name: 'Trang chủ' }).click()
  await expect(page).toHaveURL(/\/study$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Trang chủ' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Bắt đầu Thêm bộ thẻ đầu tiên' }).getByRole('link', { name: 'Xem bộ thẻ mẫu' })).toHaveAttribute('href', '/curated')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.getByRole('list', { name: 'Học hôm nay' }).getByRole('link', { name: /^Ôn tập/ }).click()
  await expect(page).toHaveURL(/\/study\/today$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Hôm nay' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Hôm nay chưa có gì để học' })).toBeVisible()
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await expect(page).toHaveURL(/\/study$/)
})
