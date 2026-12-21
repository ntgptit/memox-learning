import { expect, test, type Page } from '@playwright/test'

// Network-free: these flows never reach Supabase (CI builds without Supabase env, and
// a local build must not create accounts). Calls to Supabase are covered by unit tests.

function trackErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  return errors
}

test.describe('Auth screens', () => {
  test('a visitor without a session lands on sign-in', async ({ page }) => {
    const errors = trackErrors(page)
    await page.goto('/')
    await expect(page).toHaveURL(/\/login\?next=%2F$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Đăng nhập' })).toBeVisible()
    expect(errors).toEqual([])
  })

  test('sign-in links lead to sign-up and forgot password, which validate before sending', async ({ page }) => {
    await page.goto('/login?next=%2Fdecks')
    await page.getByRole('link', { name: 'Đăng ký' }).click()
    await expect(page).toHaveURL(/\/register\?next=%2Fdecks$/)
    await expect(page.getByRole('heading', { level: 1, name: 'Tạo tài khoản' })).toBeVisible()

    await page.getByRole('textbox', { name: 'Email' }).fill('an@example.com')
    await page.getByLabel('Mật khẩu', { exact: true }).fill('short')
    await page.getByRole('button', { name: 'Đăng ký' }).click()
    await expect(page.getByText('Mật khẩu cần ít nhất 8 ký tự.')).toBeVisible()

    await page.getByRole('link', { name: 'Đăng nhập' }).click()
    await page.getByRole('link', { name: 'Quên mật khẩu?' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Quên mật khẩu' })).toBeVisible()
    await page.getByRole('button', { name: 'Gửi liên kết' }).click()
    await expect(page.getByText('Email không hợp lệ.')).toBeVisible()
  })

  test('the password field can be shown and hidden', async ({ page }) => {
    await page.goto('/login')
    const password = page.getByLabel('Mật khẩu', { exact: true })
    await expect(password).toHaveAttribute('type', 'password')
    await page.getByRole('button', { name: 'Hiện mật khẩu' }).click()
    await expect(password).toHaveAttribute('type', 'text')
  })

  test('an email link without a code returns to sign-in with a notice', async ({ page }) => {
    await page.goto('/auth/callback?next=%2Fdecks')
    await expect(page).toHaveURL(/\/login\?error=callback$/)
    await expect(page.getByText('Liên kết đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.')).toBeVisible()
  })

  test('the reset page without a recovery session offers a new link', async ({ page }) => {
    await page.goto('/reset-password')
    await expect(page.getByRole('heading', { level: 1, name: 'Liên kết không hợp lệ hoặc đã hết hạn' })).toBeVisible()
    await page.getByRole('link', { name: 'Yêu cầu liên kết mới' }).click()
    await expect(page).toHaveURL(/\/forgot-password$/)
  })
})
