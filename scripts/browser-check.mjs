// Shared by the browser checks (verify-screen, the SP suite of docs/process/ui-exemplars/client/tools/sp, the /dev page check): how to open a context per
// kind of device, cut the backend, seed the local database, switch width and colour scheme on an open page, wait until a page is ready to measure, and wait
// until the e2e build served by `pnpm check:serve` has caught up with the last edit (M24, WBS 24.1t).
//
//   browserLaunchOptions()                options of chromium.launch: a closed proxy on loopback, so nothing the routes miss reaches the network
//   deviceOf(width)                       'phone' (<= 600 px) or 'desktop'
//   contextOptions({ width, mode })       options of browser.newContext for that width (touch on a phone, service worker blocked, reduced motion)
//   cutBackend(context, { rpc })          aborts Supabase and PowerSync over HTTP, closes their WebSockets; `rpc(name, route)` may answer an RPC (or a table read, `table:<name>`) first
//   signIn(context, session)              stores the e2e fake session before any script of the app runs
//   seed(page, statements)                waits for the e2e database hook and runs the statements in one write transaction (executeAll)
//   applyViewport(page, width, { phoneHeight })  the reference window of that width on an open page (phoneHeight: 640 for a small phone)
//   applyMode(page, mode)                 emulates the colour scheme; reloads once when `.dark` on <html> does not follow
//   settle(page, { quietMs, maxMs })      fonts loaded, images loaded, nothing aria-busy, then the DOM quiet for quietMs (250), at most maxMs (4000) in all
//   waitForFreshBuild({ appDir })         when check:serve runs: waits until dist-e2e/index.html is newer than every input of the build
//
// Waits are conditions, never fixed pauses: a fixed pause is too short on a slow machine and wasted time on a fast one.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const APP_DIR = join(ROOT, 'apps/web')
export const E2E_OUT_DIR = 'dist-e2e'
export const PHONE_MAX_WIDTH = 600

/**
 * The `playwright` package (chromium, devices). apps/web depends on @playwright/test only, and pnpm does not hoist its `playwright` dependency, so
 * `require('playwright')` from apps/web fails with "Cannot find module" (defect 2026-12-12-gate-spawn-fails-on-windows). Resolved from where
 * @playwright/test is: the very version it pins.
 */
export function requirePlaywright() {
  const app = createRequire(join(APP_DIR, 'package.json'))
  return createRequire(app.resolve('@playwright/test'))('playwright')
}
/** Reference windows (owner 2026-12-09): a 360 × 800 phone, a 1440 × 900 desktop, 1920 × 1080 for overflow; any other width is 900 px tall. */
const REFERENCE_HEIGHTS = { 360: 800, 1440: 900, 1920: 1080 }
export const BACKEND = /supabase\.co|powersync\.journeyapps\.com/
const SESSION_KEY = 'sb-zrzibcjffwozemjlmdcp-auth-token'
const CHECK_SERVE_RECORD = '.verify-screen/check-serve.json'

/** A proxy address nothing listens on: a connection Chromium sends there fails at once, on loopback. */
export const CLOSED_PROXY = 'http://127.0.0.1:1'

/**
 * Options of chromium.launch for a measuring run (defect 2026-12-12-verify-screen-sync-worker-escapes-backend-cut): PowerSync syncs from a
 * SharedWorker, and context.route / routeWebSocket never see a shared worker's requests, so cutBackend alone let a signed-in run reach the real
 * PowerSync. Every connection other than loopback (and `allowHosts`) goes to CLOSED_PROXY instead; the preview on 127.0.0.1 or localhost bypasses it, and the routes of
 * cutBackend still answer first. Same as docs/process/m24-cross-review/t1/local-browser.cjs. `proxyServer` is for the test that watches the proxy.
 */
export function browserLaunchOptions({ proxyServer = CLOSED_PROXY, allowHosts = [] } = {}) {
  // `allowHosts`: a static host a page cannot do without (the SP suite's concept files load their fonts from cdn.jsdelivr.net); it goes direct.
  const backend = allowHosts.find((host) => BACKEND.test(host))
  if (backend !== undefined) throw new Error(`browserLaunchOptions: ${backend} is a backend host; a measuring run never reaches it`)
  return { proxy: { server: proxyServer, bypass: ['127.0.0.1', 'localhost', ...allowHosts].join(',') } }
}

export function deviceOf(width) {
  return width <= PHONE_MAX_WIDTH ? 'phone' : 'desktop'
}

/** The window of a width; `phoneHeight` (640, R2-0: the fold of a small phone) replaces the height of a phone width only. */
export function viewportFor(width, { phoneHeight } = {}) {
  if (phoneHeight !== undefined && deviceOf(width) === 'phone') return { width, height: phoneHeight }
  return { width, height: REFERENCE_HEIGHTS[width] ?? 900 }
}

/**
 * Options of a context for one width and mode. A phone has touch and the mobile flag: the app changes density and type size on `(pointer: coarse)`.
 * The service worker is blocked: its "ready offline" toast lands at a moment that differs between runs.
 */
export function contextOptions({ width, mode = 'light', phoneHeight, ...extra }) {
  const phone = deviceOf(width) === 'phone'
  return { viewport: viewportFor(width, { phoneHeight }), colorScheme: mode, hasTouch: phone, isMobile: phone, reducedMotion: 'reduce', serviceWorkers: 'block', ...extra }
}

/**
 * Cuts the backend of every page of the context: HTTP calls to Supabase and PowerSync fail as offline, and their WebSockets are closed at once
 * (`route` does not see WebSockets; an open sync socket kept the page busy). `rpc(name, route)` returns true when it answered an RPC itself.
 * Returns live counters, for tests and logs.
 */
/** The name a fixture answers a Supabase call by: the RPC's name, or `table:<name>` for a read of a table (`client.from('languages')`). */
export function backendCallName(url) {
  const rpc = /\/rest\/v1\/rpc\/(\w+)/.exec(url)?.[1]
  if (rpc !== undefined) return rpc
  const table = /\/rest\/v1\/(\w+)/.exec(url)?.[1]
  return table === undefined ? undefined : `table:${table}`
}

export async function cutBackend(context, { rpc = () => false } = {}) {
  const counters = { requestsCut: 0, socketsClosed: 0 }
  await context.route(BACKEND, async (route) => {
    const name = backendCallName(route.request().url())
    if (name !== undefined && (await rpc(name, route))) return
    counters.requestsCut += 1
    await route.abort('internetdisconnected')
  })
  await context.routeWebSocket(BACKEND, (socket) => {
    counters.socketsClosed += 1
    socket.close({ code: 1000, reason: 'backend cut by the check' })
  })
  return counters
}

/** Stores the e2e fake session before any script of the app runs. */
export async function signIn(context, session) {
  await context.addInitScript(([key, value]) => { try { localStorage.setItem(key, value) } catch { /* no storage */ } }, [SESSION_KEY, JSON.stringify(session)])
}

/**
 * Seeds the local database of the e2e build in one write transaction (the hook `executeAll`): 68 single statements took 756 ms, one transaction 168 ms.
 * The database lives in the context (IndexedDB): seed a context once, every later page and route of it sees the rows.
 */
export async function seed(page, statements) {
  await page.waitForFunction(() => window.__studybloomE2E !== undefined)
  await page.evaluate(async (list) => window.__studybloomE2E.executeAll(list), statements)
}

/**
 * Whether the page's `(pointer: coarse)` is the one of the device of `width` (touch on a phone). Some Chromium versions turn it off on a touch
 * context after a full-page screenshot, until the next load (defect 2026-12-10-playwright-fullpage-shot-drops-coarse-pointer; not Chromium 159): check before measuring, open again when false.
 */
export async function pointerMatches(page, width) {
  const coarse = await page.evaluate(() => matchMedia('(pointer: coarse)').matches)
  return coarse === (deviceOf(width) === 'phone')
}

export async function applyViewport(page, width, { phoneHeight } = {}) {
  await page.setViewportSize(viewportFor(width, { phoneHeight }))
}

/** Whether `.dark` on <html> matches the mode, polled for up to `timeoutMs`. */
async function darkClassMatches(page, mode, timeoutMs) {
  try {
    await page.waitForFunction((dark) => document.documentElement.classList.contains('dark') === dark, mode === 'dark', { timeout: timeoutMs, polling: 50 })
    return true
  } catch {
    return false
  }
}

/**
 * Emulates the colour scheme on an open page. The app follows the OS setting live (useDarkMode), so `.dark` on <html> flips without a reload; when it does
 * not, the page is reloaded once (the emulation stays for the reload) rather than measured in the wrong mode. `followed` is false when even that failed.
 */
export async function applyMode(page, mode) {
  await page.emulateMedia({ colorScheme: mode })
  if (await darkClassMatches(page, mode, 1000)) return { mode, followed: true, reloaded: false }
  await page.reload({ waitUntil: 'load' })
  return { mode, followed: await darkClassMatches(page, mode, 2000), reloaded: true }
}

/**
 * Waits until the page is ready to measure: web fonts loaded, every image loaded or failed, nothing `aria-busy="true"`, then no DOM change for `quietMs`;
 * never longer than `maxMs` in all. Returns { ms, settled } (settled false: the cap was reached, the page kept changing).
 */
export async function settle(page, { quietMs = 250, maxMs = 4000 } = {}) {
  return page.evaluate(async ({ quietMs, maxMs }) => {
    const start = performance.now()
    const left = () => Math.max(0, maxMs - (performance.now() - start))
    const capped = (promise) => Promise.race([promise, new Promise((done) => setTimeout(done, left()))])
    await capped(document.fonts.ready)
    const pending = [...document.images].filter((image) => !image.complete)
    await capped(Promise.all(pending.map((image) => new Promise((done) => { image.addEventListener('load', done, { once: true }); image.addEventListener('error', done, { once: true }) }))))
    const busy = () => document.querySelector('[aria-busy="true"], #launch:not([hidden]), #root[inert]') !== null
    const settled = await new Promise((done) => {
      let quiet
      const finish = (value) => { observer.disconnect(); clearTimeout(quiet); clearTimeout(cap); done(value) }
      const restart = () => { clearTimeout(quiet); quiet = setTimeout(() => (busy() ? restart() : finish(true)), quietMs) }
      const observer = new MutationObserver(restart)
      observer.observe(document, { subtree: true, childList: true, attributes: true, characterData: true })
      const cap = setTimeout(() => finish(false), left())
      restart()
    })
    return { ms: Math.round(performance.now() - start), settled }
  }, { quietMs, maxMs })
}

/**
 * Scrolls the page down to its bottom a screen at a time, then back to the top, so every block that reads its data once it comes near the screen
 * (IntersectionObserver: the Học page's curated decks, M24) has started its read before the page is measured; the caller settles afterwards. The
 * page's own scroller (the document, or a tall element that scrolls in its place) is walked; a page that does not scroll is left alone. Returns the
 * screens walked per scroller. Defect 2026-12-11-home-curated-loading-in-unscrolled-shot: a full-page shot taken without scrolling showed a lazy
 * block at "Đang tải…", a state nobody sees once the block is on screen.
 */
export async function revealLazyBlocks(page, { maxScreens = 40 } = {}) {
  return page.evaluate(async (maxScreens) => {
    const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    const scrollers = [document.scrollingElement ?? document.documentElement]
    for (const element of document.querySelectorAll('body *')) {
      const style = getComputedStyle(element)
      if (!/(auto|scroll)/.test(style.overflowY) || element.scrollHeight <= element.clientHeight + 1) continue
      if (element.clientHeight >= window.innerHeight / 2) scrollers.push(element)
    }
    const walked = []
    for (const scroller of scrollers) {
      if (scroller.scrollHeight <= scroller.clientHeight + 1) continue
      const start = scroller.scrollTop
      let screens = 0
      for (let top = 0; screens < maxScreens; screens += 1) {
        scroller.scrollTop = top
        await frames()
        if (top >= scroller.scrollHeight - scroller.clientHeight) break
        top = Math.min(top + Math.max(1, Math.floor(scroller.clientHeight * 0.8)), scroller.scrollHeight - scroller.clientHeight)
      }
      scroller.scrollTop = scroller === scrollers[0] ? 0 : start
      await frames()
      walked.push(screens + 1)
    }
    return walked
  }, maxScreens)
}

const SKIP_DIRS = new Set(['node_modules', '.tanstack', 'dist', E2E_OUT_DIR, '.git'])
const GENERATED = new Set(['src/app/routeTree.gen.ts'])
const ROOT_INPUTS = /^(\.env.*|index\.html|vite\.config\.[cm]?[jt]s|package\.json|tsconfig.*\.json)$/

/** Latest modification time (ms) of what the e2e build reads: src/ and public/ (minus the route tree it writes) and the config files of the app. */
export function newestInputMtime(appDir = APP_DIR) {
  let newest = 0
  const visit = (dir, rel) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`
      if (entry.isDirectory() && !SKIP_DIRS.has(entry.name)) visit(path, relPath)
      if (entry.isFile() && !GENERATED.has(relPath)) newest = Math.max(newest, statSync(path).mtimeMs)
    }
  }
  for (const dir of ['src', 'public']) if (existsSync(join(appDir, dir))) visit(join(appDir, dir), dir)
  for (const name of readdirSync(appDir)) if (ROOT_INPUTS.test(name) && statSync(join(appDir, name)).isFile()) newest = Math.max(newest, statSync(join(appDir, name)).mtimeMs)
  return newest
}

/**
 * Whether dist-e2e/index.html was written after the last edit of an input (the watch build rewrites it on every rebuild) and not before `notBefore` (ms):
 * check:serve passes its start time, so a build left by an earlier run is not served as the current one.
 */
export function buildIsFresh({ appDir = APP_DIR, outDir = E2E_OUT_DIR, notBefore = 0 } = {}) {
  const index = join(appDir, outDir, 'index.html')
  if (!existsSync(index)) return false
  const built = statSync(index).mtimeMs
  return built >= notBefore && built >= newestInputMtime(appDir)
}

/** Polls until the build is fresh. Throws after `timeoutMs`: measuring an old build passes or fails the wrong code. Returns { fresh, waitedMs }. */
export async function waitForFreshBuild({ appDir = APP_DIR, outDir = E2E_OUT_DIR, notBefore = 0, timeoutMs = 60_000, pollMs = 200, sleep = (ms) => new Promise((done) => setTimeout(done, ms)) } = {}) {
  const started = Date.now()
  for (;;) {
    if (buildIsFresh({ appDir, outDir, notBefore })) return { fresh: true, waitedMs: Date.now() - started }
    if (Date.now() - started >= timeoutMs) throw new Error(`${outDir} is older than the last edit after ${Math.round(timeoutMs / 1000)} s: is \`pnpm check:serve\` still building? Its log shows the build error.`)
    await sleep(pollMs)
  }
}

/**
 * The build a run started on (Lead 2026-12-11): `waitForFreshBuild` only waits before the first page, so a rebuild in the middle of a run (an edit or
 * a merge in the worktree; the watch build empties dist-e2e first) went unseen and rows measured a half-loaded page. `changed()` is null while the
 * run still serves that build, else the reason: index.html rewritten or gone, or an input edited after it (a rebuild is coming). A run that sees a
 * change fails instead of measuring again: re-planning mid-run around a build in progress is harder to trust than running again.
 */
export function watchBuild({ appDir = APP_DIR, outDir = E2E_OUT_DIR } = {}) {
  const index = join(appDir, outDir, 'index.html')
  const stampOf = () => (existsSync(index) ? statSync(index).mtimeMs : null)
  const started = stampOf()
  return {
    changed() {
      const now = stampOf()
      if (now !== started) return `build changed during the run (${outDir}/index.html ${now === null ? 'removed: a rebuild is in progress' : 'rewritten'}); measure again once it is done`
      if (started !== null && newestInputMtime(appDir) > started) return `an input of the build was edited during the run (a rebuild follows); measure again once check:serve has rebuilt`
      return null
    },
  }
}

/** Records that check:serve runs in this process (the checks then wait for its build). */
export function writeCheckServe(root = ROOT, { port }) {
  const file = join(root, CHECK_SERVE_RECORD)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify({ pid: process.pid, port, startedAt: new Date().toISOString() }))
}

/** The check:serve record when its process is alive, else null. */
export function readCheckServe(root = ROOT) {
  const file = join(root, CHECK_SERVE_RECORD)
  if (!existsSync(file)) return null
  try {
    const record = JSON.parse(readFileSync(file, 'utf8'))
    process.kill(record.pid, 0)
    return record
  } catch {
    return null
  }
}

/** Before measuring `base`: when it is the check:serve preview, wait for its build to catch up. Returns the milliseconds waited, or null when not served. */
export async function waitForCheckServe(base, { root = ROOT, ...options } = {}) {
  const served = readCheckServe(root)
  if (served === null) return null
  const url = new URL(base)
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
  if (!local || Number(url.port) !== served.port) return null
  return (await waitForFreshBuild(options)).waitedMs
}
