import { expect, test } from '@playwright/test'

// The cached theme and language must be on <html> before React mounts, otherwise a
// reload flashes the default (light, Vietnamese) first. `commit` resolves before the
// module script runs, so the inline script in index.html is the only thing that can
// have set these.

test.describe('Appearance on first paint', () => {
  test('applies the cached dark theme and English before the app boots', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('sb.appearance', JSON.stringify({ theme: 'dark', locale: 'en' }))
    })
    await page.route('**/src/main.tsx*', (route) => route.abort())
    await page.route('**/assets/index-*.js', (route) => route.abort())
    await page.goto('/login', { waitUntil: 'domcontentloaded' })

    const html = page.locator('html')
    await expect(html).toHaveClass(/dark/)
    await expect(html).toHaveAttribute('lang', 'en')
  })

  test('keeps the defaults when nothing is cached', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.route('**/assets/index-*.js', (route) => route.abort())
    await page.goto('/login', { waitUntil: 'domcontentloaded' })

    const html = page.locator('html')
    await expect(html).not.toHaveClass(/dark/)
    await expect(html).toHaveAttribute('lang', 'vi')
  })

  test('the system preference follows the OS before the app boots', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.addInitScript(() => {
      window.localStorage.setItem('sb.appearance', JSON.stringify({ theme: 'system', locale: 'vi' }))
    })
    await page.route('**/assets/index-*.js', (route) => route.abort())
    await page.goto('/login', { waitUntil: 'domcontentloaded' })

    await expect(page.locator('html')).toHaveClass(/dark/)
  })
})
