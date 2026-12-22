// Playwright helpers shared by live verification scripts.
import { DEFAULTS } from './books.mjs'

export async function launch(require, { audio = false } = {}) {
  const { chromium } = require('@playwright/test')
  const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'] })
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  if (audio) {
    await context.addInitScript(() => {
      window.__ebAudio = []
      const play = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function (...args) {
        window.__ebAudio.push({ el: this, startAt: this.currentTime })
        return play.apply(this, args)
      }
    })
  }
  const page = await context.newPage()
  const pageErrors = []
  page.on('pageerror', (e) => pageErrors.push(e.message))
  return { browser, context, page, pageErrors }
}

// Supabase Edge Functions (media: read-url for images/audio) answer CORS only for origins in *_ALLOWED_ORIGINS.
// When testing an unmerged branch served locally (serve-branch.sh, http://localhost:4180), bridge Edge Function
// requests inside Playwright so preflights succeed locally while auth, RLS, and signed R2 URLs remain real.
// Never enabled for non-local bases. Opt out: EBOOK_NO_CORS_BRIDGE=1.
export function isLocalBase(base) {
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(new URL(base).origin)
}

export async function bridgeFunctionsCors(context, base) {
  if (!isLocalBase(base) || process.env.EBOOK_NO_CORS_BRIDGE === '1') return false
  const local = new URL(base).origin
  const prod = new URL(process.env.EBOOK_CORS_ORIGIN ?? DEFAULTS.baseUrl).origin
  const allow = {
    'access-control-allow-origin': local,
    'access-control-allow-credentials': 'true',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
    vary: 'Origin',
  }
  await context.route(/\.supabase\.co\/functions\/v1\//, async (route) => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: allow })
    const res = await route.fetch({ headers: { ...req.headers(), origin: prod } })
    const headers = { ...res.headers() }
    for (const k of Object.keys(headers)) if (k.startsWith('access-control-')) delete headers[k]
    return route.fulfill({ response: res, headers: { ...headers, ...allow } })
  })
  console.log(`CORS bridge on for ${local} -> Edge Functions answered as ${prod} (browser.mjs bridgeFunctionsCors)`)
  return true
}

export async function login(page, base, admin) {
  await bridgeFunctionsCors(page.context(), base)
  await page.goto(`${base}/login`, { waitUntil: 'networkidle', timeout: 45000 })
  for (let attempt = 1; attempt <= 3; attempt++) {
    const email = page.locator('input[type="email"]')
    const password = page.locator('input[type="password"]')
    await email.click()
    await email.fill('')
    await email.pressSequentially(admin.ADMIN_TEST_EMAIL, { delay: 15 })
    await password.click()
    await password.fill('')
    await password.pressSequentially(admin.ADMIN_TEST_PASSWORD, { delay: 15 })
    if ((await email.inputValue()) !== admin.ADMIN_TEST_EMAIL || (await password.inputValue()).length === 0) {
      await page.waitForTimeout(1500)
      continue
    }
    await page.locator('button[type="submit"]').click()
    try {
      await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 25000 })
      return
    } catch (e) {
      if (attempt === 3) throw e
    }
  }
  throw new Error('login failed: the form never held the credentials')
}

export async function waitForImages(page) {
  for (const img of await page.locator('[data-book] img').all()) await img.scrollIntoViewIfNeeded().catch(() => {})
  const done = await page
    .waitForFunction(() => [...document.querySelectorAll('[data-book] img')].every((im) => im.complete), null, { timeout: DEFAULTS.imageWaitMs })
    .then(() => true)
    .catch(() => false)
  await page.waitForTimeout(300)
  return done
}

export async function waitForPlaying(page, btn) {
  let status = 'idle'
  const steps = Math.ceil(DEFAULTS.cueWaitMs / 250)
  for (let i = 0; i < steps && status !== 'playing' && status !== 'error'; i++) {
    await page.waitForTimeout(250)
    status = (await btn.getAttribute('data-audio-status')) ?? 'idle'
  }
  return status
}
