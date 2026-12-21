import { expect, test } from '@playwright/test'

import { localRows, openSignedIn } from './support.js'

// WBS 6.1: installable, and the app shell opens offline after the first visit.
test.use({ serviceWorkers: 'allow' })

test('the manifest makes the app installable', async ({ page, request }) => {
  await page.goto('/login')
  const href = await page.locator('link[rel="manifest"]').getAttribute('href')
  expect(href).not.toBeNull()
  const manifest = (await (await request.get(href ?? '')).json()) as Record<string, unknown>
  expect(manifest).toMatchObject({ name: 'MemoX', display: 'standalone', start_url: '/' })
  const icons = manifest.icons as { src: string; sizes: string; purpose?: string }[]
  expect(icons.map((icon) => icon.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']))
  expect(icons.some((icon) => icon.purpose === 'maskable')).toBe(true)
  for (const icon of icons) expect((await request.get(icon.src)).ok()).toBe(true)
})

test('after the first visit the app opens without a network', async ({ page, context }) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  // First install: the precache is done and the app says so. Under a full parallel run it can take longer than the
  // default 5s.
  await expect(page.getByText('MemoX đã sẵn sàng dùng khi không có mạng.')).toBeVisible({ timeout: 15_000 })
  await page.reload()
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)

  await context.setOffline(true)
  // A deep link the server never saw offline: the service worker answers with the app shell.
  await page.goto('/register')
  await expect(page.getByRole('heading', { level: 1, name: 'Tạo tài khoản' })).toBeVisible()
})

test('signed in, a reload without a network still opens the local database', async ({ page, context }) => {
  await openSignedIn(page, '/decks')
  await expect(page.getByRole('heading', { name: 'Chưa có bộ thẻ nào' })).toBeVisible()
  // Active means installed, so the precache is complete. It holds the SQLite WASM the local
  // database loads: Playwright's offline mode does not reach PowerSync's shared worker, so the
  // cold start below alone cannot show the WASM is available offline.
  const precached = await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    const urls = await Promise.all((await caches.keys()).map(async (name) => (await (await caches.open(name)).keys()).map((request) => request.url)))
    return urls.flat()
  })
  expect(precached.some((url) => /\/assets\/wa-sqlite-async-[^/]+\.wasm/.test(url))).toBe(true)

  // A cold start offline: no HTTP cache, no worker left from the first page.
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.clearBrowserCache')
  await context.setOffline(true)
  await page.close()
  const cold = await context.newPage()
  await cold.goto('/decks')
  // Shell, workers and WASM all come from the precache: the deck list reads the local database. A cold start reads
  // the font and the WASM from the cache; under a full parallel run that takes more than the default 5s.
  await expect(cold.getByRole('heading', { name: 'Chưa có bộ thẻ nào' })).toBeVisible({ timeout: 15_000 })
  expect(await localRows(cold, 'SELECT 1 AS ok')).toEqual([{ ok: 1 }])
})

test('when the browser says the app is installable, a toast offers the install and opens the browser dialog', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  // Chromium fires beforeinstallprompt only for a real install candidate; stand one in, with a prompt() we can see.
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true })
    const prompted = { count: 0 }
    Object.assign(window, { prompted })
    Object.assign(event, { prompt: async () => void prompted.count++, userChoice: Promise.resolve({ outcome: 'accepted' }) })
    window.dispatchEvent(event)
  })

  const offer = page.getByText('Cài MemoX lên máy')
  await expect(offer).toBeVisible()
  await page.getByRole('button', { name: 'Cài đặt' }).click()
  await expect.poll(() => page.evaluate(() => (window as unknown as { prompted: { count: number } }).prompted.count)).toBe(1)
  await expect(offer).toBeHidden()
})

test('inside the native app shell no service worker is registered and no install is offered', async ({ page }) => {
  // WBS 6.2: the Android/iOS app loads its assets from the package. Capacitor recognises Android by the bridge object
  // its WebView injects; the same bundle then leaves the service worker out. The cases above cover the browser.
  await page.addInitScript(() => {
    ;(window as unknown as { androidBridge: { postMessage: () => void } }).androidBridge = { postMessage: () => undefined }
  })
  await page.goto('/login')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0)
  await expect(page.getByText('MemoX đã sẵn sàng dùng khi không có mạng.')).toHaveCount(0)
  // The app comes from a store: an install event (a WebView would not fire one) still offers nothing.
  await page.evaluate(() => window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: async () => undefined })))
  await expect(page.getByText('Cài MemoX lên máy')).toHaveCount(0)
})
