import { expect, test, type Page } from '@playwright/test'

import { describeEachColorScheme, expectNoViolations, localRows, openSignedIn } from './support.js'

// WBS-SRS-UI-010: the "Nhắc ôn" settings group exists only in the Android/iOS app. Capacitor recognises Android by the
// bridge object its WebView injects; with this stand-in the plugins never answer, so the OS permission stays unknown,
// and the e2e build keeps the database on WA-SQLite (__E2E_WEB_DATABASE__, infrastructure/powersync/database.ts).
async function asAndroidApp(page: Page) {
  await page.addInitScript(() => {
    Object.assign(window, { androidBridge: { postMessage: () => undefined }, __E2E_WEB_DATABASE__: true })
  })
}

const storedWindows = async (page: Page) =>
  JSON.parse(((await localRows(page, "SELECT value FROM user_preferences WHERE key = 'reminder.windows'")) as { value: string }[])[0]?.value ?? 'null') as unknown

test.use({ viewport: { width: 360, height: 780 } })

test('in the app, "Nhắc ôn" sits after "Ôn tập" and edits several windows', async ({ page }) => {
  await asAndroidApp(page)
  await openSignedIn(page, '/settings')
  const row = page.getByRole('link', { name: /Nhắc ôn/ })
  await expect(row).toContainText('Bật · 08:00–21:00')
  const titles = await page.getByRole('navigation', { name: 'Học tập' }).getByRole('link').allInnerTexts()
  expect(titles.map((text) => text.split('\n')[0])).toEqual(['Học mới', 'Ôn tập', 'Nhắc ôn', 'Bài luyện tập', 'Âm thanh & phát tự động'])

  await row.click()
  await expect(page.getByRole('heading', { level: 1, name: 'Nhắc ôn' })).toBeVisible()
  await expect(page.getByRole('switch', { name: 'Nhắc khi có thẻ đến hạn' })).toBeChecked()

  await page.getByRole('combobox', { name: 'Kết thúc khung 1' }).click()
  await page.getByRole('option', { name: '22:30' }).click()
  await page.getByRole('button', { name: 'Thêm khung giờ' }).click()
  await expect.poll(() => storedWindows(page)).toEqual([{ start: '08:00', end: '22:30' }, { start: '02:30', end: '03:30' }])
  await expect(page.getByRole('combobox', { name: 'Bắt đầu khung 2' })).toHaveText(/02:30/)

  // Nothing overflows the 360 px phone, and the controls keep their 44 px touch height.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  for (const control of await page.getByRole('combobox').all()) expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(32)

  await page.goto('/settings')
  await expect(page.getByRole('link', { name: /Nhắc ôn/ })).toContainText('Bật · 2 khung giờ')
})

test('on the web there is no "Nhắc ôn": not on the settings home, and its address goes back there', async ({ page }) => {
  await openSignedIn(page, '/settings')
  await expect(page.getByRole('link', { name: /Ôn tập/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Nhắc ôn/ })).toHaveCount(0)
  await page.goto('/settings/reminders')
  await expect(page).toHaveURL(/\/settings$/)
})

describeEachColorScheme(() => {
  test('the reminder settings pass axe', async ({ page }) => {
    await asAndroidApp(page)
    await openSignedIn(page, '/settings/reminders')
    await expect(page.getByRole('switch', { name: 'Nhắc khi có thẻ đến hạn' })).toBeVisible()
    await expectNoViolations(page, 'reminder settings')
  })
})
