// Playwright helpers shared by live verification scripts.
import { execFileSync } from 'node:child_process'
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

// Trusted remote HTTPS origins come ONLY from explicit allowlists (defaults.allowedOrigins + EBOOK_ALLOWED_ORIGINS),
// never silently expanded by DEFAULTS.baseUrl when an allowlist was explicitly configured.
export function trustedOrigins() {
  const out = new Set()
  const add = (u) => {
    try {
      const parsed = new URL(u)
      if (parsed.protocol === 'https:') out.add(parsed.origin)
    } catch {}
  }
  const configured = Array.isArray(DEFAULTS.allowedOrigins) ? DEFAULTS.allowedOrigins : []
  for (const o of configured) add(o)
  for (const o of String(process.env.EBOOK_ALLOWED_ORIGINS ?? '').split(',').filter(Boolean)) add(o.trim())
  return out
}

function probeListeningPreviewProcess(portNum) {
  try {
    if (process.platform === 'win32') {
      const ps = [
        `$lids = @(Get-NetTCPConnection -LocalPort ${portNum} -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique)`,
        'if ($lids.Count -ne 1) { exit 0 }',
        '$lid = $lids[0]',
        '$p = Get-CimInstance Win32_Process -Filter "ProcessId=$lid" -ErrorAction SilentlyContinue',
        'if ($p) { Write-Output ("$lid|" + $p.CreationDate.ToUniversalTime().ToString("o") + "|" + $p.CommandLine) }',
      ].join('; ')
      const out = execFileSync('powershell.exe', ['-NoProfile', '-Command', ps], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
      if (!out) return null
      const first = out.indexOf('|')
      const second = first === -1 ? -1 : out.indexOf('|', first + 1)
      if (first === -1 || second === -1) return null
      return {
        pid: Number.parseInt(out.slice(0, first).trim(), 10),
        creationDate: out.slice(first + 1, second).trim(),
        commandLine: out.slice(second + 1),
      }
    }
    let pids = []
    try {
      pids = [
        ...new Set(
          execFileSync('lsof', [`-tiTCP:${portNum}`, '-sTCP:LISTEN'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ]
    } catch {
      const ss = execFileSync('ss', ['-ltnp', `sport = :${portNum}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      pids = [...new Set([...ss.matchAll(/pid=(\d+)/g)].map((m) => m[1]))]
    }
    if (pids.length !== 1) return null
    const pid = Number.parseInt(pids[0], 10)
    if (!Number.isInteger(pid) || pid <= 0) return null
    const lstart = execFileSync('ps', ['-o', 'lstart=', '-p', String(pid)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().replace(/\s+/g, ' ')
    const commandLine = execFileSync('ps', ['-o', 'args=', '-p', String(pid)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    return { pid, creationDate: lstart, commandLine }
  } catch {
    return null
  }
}

export function isMatchingPreviewCommand(commandLine, portNum, expectedOutDir) {
  const norm = (s) => (process.platform === 'win32' ? String(s ?? '').replace(/\\/g, '/').toLowerCase() : String(s ?? ''))
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const nCmd = norm(commandLine)
  const nOut = norm(expectedOutDir)
  const hasVite = nCmd.includes('vite')
  const hasPreview = /(^|\s)preview(\s|$)/.test(nCmd)
  const hasPort = new RegExp(`(^|\\s)--port(?:=|\\s+)${esc(String(portNum))}(?:\\s|$)`).test(nCmd)
  const hasOut = new RegExp(`(^|\\s)--outdir(?:=|\\s+)(?:"${esc(nOut)}"|'${esc(nOut)}'|${esc(nOut)})(?:\\s|$)`, 'i').test(nCmd)
  return hasVite && hasPreview && hasPort && hasOut
}

function readLocalServeState(port) {
  const candidates = []
  if (process.env.SERVE_STATE) candidates.push(path.resolve(process.env.SERVE_STATE))
  if (WORKSPACE) candidates.push(path.join(WORKSPACE, `.serve-${port}`))
  candidates.push(path.join(os.tmpdir(), 'memox-ebook-serve', `.serve-${port}`))
  for (const dir of candidates) {
    const buildFile = path.join(dir, 'build.json')
    const metaFile = path.join(dir, 'preview.meta.json')
    if (!fs.existsSync(buildFile)) continue
    let build = null
    let preview = null
    try {
      build = JSON.parse(fs.readFileSync(buildFile, 'utf8'))
    } catch {}
    try {
      preview = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, 'utf8')) : null
    } catch {}
    return { dir, build, preview }
  }
  return null
}

// Verify that base URL is an explicitly trusted origin before sending credentials,
// and when targeting a local preview, verify valid build.json + actual live listening vite preview
// (PID, creationDate, port, outDir) + matching Supabase backend (B02, G1).
export function assertTrustedBase(base, { expectedProjectRef = null, _probeListener = null } = {}) {
  const parsed = new URL(base)
  if (isLocalBase(base)) {
    const portNum = Number(parsed.port || '80')
    const state = readLocalServeState(String(portNum))
    // G1: even when EBOOK_ALLOW_UNVERIFIED_LOOPBACK=1 permits missing metadata, NEVER bypass a known backend mismatch!
    if (state?.build && typeof state.build.supabaseUrl === 'string' && state.build.supabaseUrl) {
      const knownRef = extractSupabaseProjectRef(state.build.supabaseUrl)
      if (expectedProjectRef && knownRef && knownRef !== expectedProjectRef) {
        throw new Error(
          `Preview backend mismatch: local server ${parsed.origin} was built against "${knownRef}" (${state.build.supabaseUrl}), but CLI targets "${expectedProjectRef}". Rebuild serve-branch.sh with matching env.`,
        )
      }
    }
    if (process.env.EBOOK_ALLOW_UNVERIFIED_LOOPBACK === '1') return parsed.origin
    if (!state) {
      throw new Error(
        `Refusing to send credentials to unverified loopback ${parsed.origin} (no serve-branch.sh build.json found for port ${portNum}). Start the preview with serve-branch.sh or set EBOOK_ALLOW_UNVERIFIED_LOOPBACK=1.`,
      )
    }
    const { build, preview } = state
    if (
      !build ||
      typeof build.repo !== 'string' ||
      !build.repo ||
      typeof build.outDir !== 'string' ||
      !build.outDir ||
      Number(build.port) !== portNum ||
      typeof build.supabaseUrl !== 'string' ||
      !build.supabaseUrl
    ) {
      throw new Error(`Invalid or incomplete build.json in ${state.dir}: must specify repo, outDir, port=${portNum}, and supabaseUrl`)
    }
    if (
      !preview ||
      !Number.isInteger(preview.pid) ||
      Number(preview.port) !== portNum ||
      preview.outDir !== build.outDir ||
      typeof preview.creationDate !== 'string' ||
      preview.creationDate.trim().length === 0
    ) {
      throw new Error(
        `No verified live serve-branch.sh preview process in ${state.dir} (preview.meta.json missing, mismatched, or missing creationDate). Start the preview with serve-branch.sh.`,
      )
    }
    // B02: verify the ACTUAL listening process on portNum matches preview.pid, creationDate, and vite preview command!
    const live = typeof _probeListener === 'function' ? _probeListener(portNum) : probeListeningPreviewProcess(portNum)
    if (
      !live ||
      live.pid !== preview.pid ||
      !live.creationDate ||
      live.creationDate !== preview.creationDate ||
      !isMatchingPreviewCommand(live.commandLine, portNum, build.outDir)
    ) {
      throw new Error(
        `No verified live serve-branch.sh preview listener on port ${portNum} matching preview.meta.json (expected pid=${preview.pid}, creationDate=${preview.creationDate}, outDir=${build.outDir}; observed=${live ? `pid=${live.pid},creationDate=${live.creationDate}` : 'none'}).`,
      )
    }
    const previewRef = extractSupabaseProjectRef(build.supabaseUrl)
    if (!previewRef) {
      throw new Error(`Preview build.json supabaseUrl "${build.supabaseUrl}" has no valid project ref`)
    }
    if (expectedProjectRef && previewRef !== expectedProjectRef) {
      throw new Error(
        `Preview backend mismatch: local server ${parsed.origin} was built against "${previewRef}" (${build.supabaseUrl}), but CLI targets "${expectedProjectRef}". Rebuild serve-branch.sh with matching env.`,
      )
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
    // Record play, playing, pause, and ended events BEFORE clicking so even sub-250ms clips are captured cleanly (B31).
    await context.addInitScript(() => {
      window.__ebAudio = []
      const origPlay = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function (...args) {
        if (typeof this.__ebCleanup === 'function') this.__ebCleanup()
        const rec = {
          el: this,
          startAt: this.currentTime,
          played: false,
          ended: false,
          pausedAt: null,
          maxTime: this.currentTime,
        }
        const onPlaying = () => {
          rec.played = true
          if (this.currentTime > rec.maxTime) rec.maxTime = this.currentTime
        }
        const onTimeUpdate = () => {
          if (this.currentTime > rec.maxTime) rec.maxTime = this.currentTime
        }
        const onPause = () => {
          rec.pausedAt = this.currentTime
          if (this.currentTime > rec.maxTime) rec.maxTime = this.currentTime
        }
        const onEnded = () => {
          rec.ended = true
          rec.pausedAt = this.currentTime
          if (this.currentTime > rec.maxTime) rec.maxTime = this.currentTime
        }
        this.addEventListener('playing', onPlaying)
        this.addEventListener('timeupdate', onTimeUpdate)
        this.addEventListener('pause', onPause)
        this.addEventListener('ended', onEnded)
        this.__ebCleanup = () => {
          this.removeEventListener('playing', onPlaying)
          this.removeEventListener('timeupdate', onTimeUpdate)
          this.removeEventListener('pause', onPause)
          this.removeEventListener('ended', onEnded)
        }
        window.__ebAudio.push(rec)
        const p = origPlay.apply(this, args)
        if (p && typeof p.then === 'function') {
          p.then(() => {
            rec.played = true
          }).catch(() => {})
        }
        return p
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

function assertLoginPageUrl(currentUrl, expectedOrigin) {
  const landed = new URL(currentUrl)
  if (landed.origin !== expectedOrigin || !landed.pathname.startsWith('/login')) {
    throw new Error(`Login aborted: unexpected origin/path ${landed.origin}${landed.pathname} (expected ${expectedOrigin}/login)`)
  }
}

export async function login(page, base, admin, { expectedProjectRef = null } = {}) {
  const expectedOrigin = assertTrustedBase(base, { expectedProjectRef })
  await bridgeFunctionsCors(page.context(), base)
  await page.goto(`${base}/login`, { waitUntil: 'networkidle', timeout: 45000 })
  assertLoginPageUrl(page.url(), expectedOrigin)
  for (let attempt = 1; attempt <= 3; attempt++) {
    // Re-check origin and path BEFORE EVERY credential entry attempt and BEFORE submit (B02).
    assertLoginPageUrl(page.url(), expectedOrigin)
    const email = page.locator('input[type="email"]')
    const password = page.locator('input[type="password"]')
    await email.click()
    await email.fill('')
    await email.pressSequentially(admin.ADMIN_TEST_EMAIL, { delay: 15 })
    assertLoginPageUrl(page.url(), expectedOrigin)
    await password.click()
    await password.fill('')
    await password.pressSequentially(admin.ADMIN_TEST_PASSWORD, { delay: 15 })
    if ((await email.inputValue()) !== admin.ADMIN_TEST_EMAIL || (await password.inputValue()).length === 0) {
      await page.waitForTimeout(1500)
      continue
    }
    assertLoginPageUrl(page.url(), expectedOrigin)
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

export async function waitForPlaying(page, btn, { prevAudioCount = null } = {}) {
  let status = (await btn.getAttribute('data-audio-status')) ?? 'idle'
  const steps = Math.ceil(DEFAULTS.cueWaitMs / 100)
  for (let i = 0; i < steps && status !== 'playing' && status !== 'error'; i++) {
    if (prevAudioCount !== null) {
      const eventPlayed = await page
        .evaluate((idx) => {
          const arr = window.__ebAudio
          if (!Array.isArray(arr) || arr.length <= idx) return false
          return arr.slice(idx).some((r) => r.played || r.ended)
        }, prevAudioCount)
        .catch(() => false)
      if (eventPlayed) return 'playing'
    }
    await page.waitForTimeout(100)
    status = (await btn.getAttribute('data-audio-status')) ?? 'idle'
  }
  return status
}
