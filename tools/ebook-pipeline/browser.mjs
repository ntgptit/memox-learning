// Playwright helpers shared by live verification scripts.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DEFAULTS, WORKSPACE, extractSupabaseProjectRef } from './books.mjs'

export function isLocalBase(base) {
  try {
    return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(new URL(base).origin)
  } catch {
    return false
  }
}

export function redactText(text) {
  return String(text ?? '')
    .replace(/([?&](?:token|apikey|key|password|secret|access_token|refresh_token|code)=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]')
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[JWT_REDACTED]')
}

export function sanitizeUrlForLog(rawUrl) {
  try {
    const u = new URL(rawUrl)
    return `${u.origin}${u.pathname}`
  } catch {
    return redactText(rawUrl)
  }
}

export function trustedOrigins() {
  const out = new Set()
  const add = (u) => {
    try {
      out.add(new URL(u).origin)
    } catch {}
  }
  if (DEFAULTS.baseUrl) add(DEFAULTS.baseUrl)
  for (const o of DEFAULTS.allowedOrigins ?? []) add(o)
  for (const o of String(process.env.EBOOK_ALLOWED_ORIGINS ?? '').split(',').filter(Boolean)) add(o.trim())
  return out
}

function readLocalServeMeta(port) {
  const candidates = []
  if (process.env.SERVE_STATE) candidates.push(process.env.SERVE_STATE)
  if (WORKSPACE) candidates.push(path.join(WORKSPACE, `.serve-${port}`))
  candidates.push(path.join(os.tmpdir(), 'memox-ebook-serve', `.serve-${port}`))
  for (const dir of candidates) {
    const buildFile = path.join(dir, 'build.json')
    if (fs.existsSync(buildFile)) {
      try {
        return JSON.parse(fs.readFileSync(buildFile, 'utf8'))
      } catch {}
    }
  }
  return null
}

// Verify that base URL is an explicitly trusted origin before sending credentials,
// and when targeting a local preview, verify it was built for the same Supabase backend project.
export function assertTrustedBase(base, { expectedProjectRef = null } = {}) {
  const parsed = new URL(base)
  if (isLocalBase(base)) {
    const port = parsed.port || '80'
    const meta = readLocalServeMeta(port)
    if (!meta && process.env.EBOOK_ALLOW_UNVERIFIED_LOOPBACK !== '1') {
      throw new Error(
        `Refusing to send credentials to unverified loopback ${parsed.origin} (no serve-branch.sh build.json found for port ${port}). Start the preview with serve-branch.sh or set EBOOK_ALLOW_UNVERIFIED_LOOPBACK=1.`,
      )
    }
    if (meta && expectedProjectRef && meta.supabaseUrl) {
      const previewRef = extractSupabaseProjectRef(meta.supabaseUrl)
      if (previewRef && previewRef !== expectedProjectRef) {
        throw new Error(
          `Preview backend mismatch: local server ${parsed.origin} was built against "${previewRef}" (${meta.supabaseUrl}), but CLI targets "${expectedProjectRef}". Rebuild serve-branch.sh with matching env.`,
        )
      }
    }
    return parsed.origin
  }
  if (parsed.protocol !== 'https:') {
    throw new Error(`Refusing non-HTTPS remote login origin: ${parsed.origin}`)
  }
  const allowed = trustedOrigins()
  if (!allowed.has(parsed.origin)) {
    throw new Error(`Untrusted login origin: ${parsed.origin}. Add it to defaults.allowedOrigins or EBOOK_ALLOWED_ORIGINS before signing in.`)
  }
  return parsed.origin
}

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
  page.on('pageerror', (e) => pageErrors.push(redactText(e.message)))
  return { browser, context, page, pageErrors }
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

export async function login(page, base, admin, { expectedProjectRef = null } = {}) {
  const expectedOrigin = assertTrustedBase(base, { expectedProjectRef })
  await bridgeFunctionsCors(page.context(), base)
  await page.goto(`${base}/login`, { waitUntil: 'networkidle', timeout: 45000 })
  const landed = new URL(page.url())
  if (landed.origin !== expectedOrigin || !landed.pathname.startsWith('/login')) {
    throw new Error(`Login aborted: unexpected redirect from ${expectedOrigin}/login to ${landed.origin}${landed.pathname}`)
  }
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
      await page.waitForURL((u) => u.origin === expectedOrigin && !u.pathname.includes('/login'), { timeout: 25000 })
      return
    } catch (e) {
      if (attempt === 3) throw e
    }
  }
  throw new Error('login failed: the form never held the credentials')
}

// Scroll every image of the book root into view, then verify every image loaded cleanly (complete AND naturalWidth > 0).
export async function waitForImages(page) {
  for (const img of await page.locator('[data-book] img').all()) await img.scrollIntoViewIfNeeded().catch(() => {})
  const settled = await page
    .waitForFunction(() => [...document.querySelectorAll('[data-book] img')].every((im) => im.complete), null, { timeout: DEFAULTS.imageWaitMs })
    .then(() => true)
    .catch(() => false)
  await page.waitForTimeout(300)
  if (!settled) return false
  const healthy = await page.evaluate(() => [...document.querySelectorAll('[data-book] img')].every((im) => im.complete && im.naturalWidth > 0))
  return healthy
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
