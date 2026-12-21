import { expect, test } from '@playwright/test'

import { describeEachColorScheme, expectNoViolations } from './support.js'

// WBS 6.6: automated WCAG 2.1 AA checks (axe), light and dark. Axe finds what can be found mechanically;
// keyboard and screen-reader flows are covered by the other specs and need a manual pass before release.
// Public screens: the auth screens.

describeEachColorScheme(() => {
  test('auth screens', async ({ page }) => {
    for (const path of ['/login', '/register', '/forgot-password']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expectNoViolations(page, path)
    }
  })
})
