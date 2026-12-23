import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, before, describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

import { applyMode, backendCallName, buildIsFresh, contextOptions, cutBackend, deviceOf, newestInputMtime, pointerMatches, readCheckServe, requirePlaywright, revealLazyBlocks, settle, waitForFreshBuild, watchBuild, writeCheckServe } from './browser-check.mjs'

const ROOT = resolve(fileURLToPath(import.meta.url), '../..')

describe('devices and contexts', () => {
  it('a width up to 600 px is a phone, anything wider a desktop', () => {
    assert.equal(deviceOf(360), 'phone')
    assert.equal(deviceOf(600), 'phone')
    assert.equal(deviceOf(1440), 'desktop')
    assert.equal(deviceOf(1920), 'desktop')
  })

  it('a phone context has touch and the mobile viewport; both block the service worker and reduce motion', () => {
    const phone = contextOptions({ width: 360, mode: 'light' })
    assert.deepEqual([phone.isMobile, phone.hasTouch, phone.viewport.width, phone.viewport.height], [true, true, 360, 800])
    const desktop = contextOptions({ width: 1440, mode: 'dark' })
    assert.deepEqual([desktop.isMobile, desktop.hasTouch, desktop.viewport.height, desktop.colorScheme], [false, false, 900, 'dark'])
    for (const options of [phone, desktop]) assert.deepEqual([options.serviceWorkers, options.reducedMotion], ['block', 'reduce'])
  })
})

describe('freshness of the e2e build', () => {
  let app
  const write = (file, text, seconds) => {
    mkdirSync(join(app, file, '..'), { recursive: true })
    writeFileSync(join(app, file), text)
    utimesSync(join(app, file), seconds, seconds)
  }
  before(() => {
    app = mkdtempSync(join(tmpdir(), 'browser-check-'))
    write('index.html', 'html', 100)
    write('vite.config.ts', 'config', 100)
    write('src/main.tsx', 'main', 200)
    write('src/app/routeTree.gen.ts', 'generated', 900)
    write('node_modules/x/index.js', 'dep', 900)
  })
  after(() => rmSync(app, { recursive: true, force: true }))

  it('the newest input is the latest source edit; the generated route tree and node_modules do not count', () => {
    assert.equal(newestInputMtime(app), 200_000)
  })

  it('the build is fresh only when its index.html is not older than the newest input', () => {
    assert.equal(buildIsFresh({ appDir: app }), false, 'no build yet')
    write('dist-e2e/index.html', 'built', 150)
    assert.equal(buildIsFresh({ appDir: app }), false, 'built before the last edit')
    write('dist-e2e/index.html', 'built', 250)
    assert.equal(buildIsFresh({ appDir: app }), true)
  })

  it('a build older than `notBefore` is not fresh: check:serve waits for its own first build, not one left from before', () => {
    write('dist-e2e/index.html', 'built', 250)
    assert.equal(buildIsFresh({ appDir: app, notBefore: 260_000 }), false)
    assert.equal(buildIsFresh({ appDir: app, notBefore: 240_000 }), true)
  })

  // Lead 2026-12-11: a merge into the worktree mid-run rebuilt dist-e2e (--emptyOutDir) while verify-screen measured; rows read a half-drawn page
  // (system glyphs 79, axe 2) and the run went on. The run notes the build it started on and checks it again before each route and at the end.
  it('watchBuild notices a rebuild between two routes, and an edit of an input that a rebuild will follow', () => {
    write('src/main.tsx', 'main', 200)
    write('dist-e2e/index.html', 'built', 250)
    const build = watchBuild({ appDir: app })
    assert.equal(build.changed(), null, 'nothing changed yet')
    write('dist-e2e/index.html', 'rebuilt', 300)
    assert.match(build.changed(), /build changed during the run/)
    write('dist-e2e/index.html', 'built', 250)
    const edited = watchBuild({ appDir: app })
    write('src/main.tsx', 'edited', 260)
    assert.match(edited.changed(), /an input of the build was edited during the run/)
    write('src/main.tsx', 'main', 200)
  })

  it('watchBuild notices a build in progress: --emptyOutDir removes index.html first', () => {
    write('dist-e2e/index.html', 'built', 250)
    const build = watchBuild({ appDir: app })
    rmSync(join(app, 'dist-e2e/index.html'))
    assert.match(build.changed(), /build changed during the run/)
    write('dist-e2e/index.html', 'built', 250)
  })

  // browser-check.mjs defines the waits; check-serve.mjs is the server itself, waiting for its own first build: neither measures a page.
  const NOT_MEASURING = ['scripts/browser-check.mjs', 'scripts/check-serve.mjs']

  it('every script that waits for the check:serve build before measuring also watches it during the run (2026-12-11-verify-screen-rebuild-during-run)', () => {
    const files = [...readdirSync(join(ROOT, 'scripts')).map((name) => `scripts/${name}`), ...readdirSync(join(ROOT, 'docs/process'), { recursive: true }).map((name) => `docs/process/${name}`)]
      .filter((file) => file.endsWith('.mjs') && !file.endsWith('.test.mjs') && !NOT_MEASURING.includes(file))
    const waiting = files.filter((file) => /\b(waitForCheckServe|waitForFreshBuild)\(/.test(readFileSync(join(ROOT, file), 'utf8')))
    assert.ok(waiting.includes('scripts/verify-screen.mjs'), `found ${waiting.join(', ')}`)
    assert.deepEqual(waiting.filter((file) => !/\bwatchBuild\(/.test(readFileSync(join(ROOT, file), 'utf8'))), [])
  })

  it('waitForFreshBuild polls until the build catches up, and gives up with a reason after the timeout', async () => {
    write('dist-e2e/index.html', 'built', 150)
    let polls = 0
    const sleep = async () => {
      polls += 1
      if (polls === 3) write('dist-e2e/index.html', 'built', 300)
    }
    const waited = await waitForFreshBuild({ appDir: app, sleep, timeoutMs: 10_000 })
    assert.equal(polls, 3)
    assert.equal(waited.fresh, true)
    write('dist-e2e/index.html', 'built', 150)
    await assert.rejects(waitForFreshBuild({ appDir: app, sleep: async () => {}, timeoutMs: 0 }), /dist-e2e is older than the last edit/)
  })

  it('the check:serve record names a live process, or reads as absent', () => {
    const root = mkdtempSync(join(tmpdir(), 'browser-check-root-'))
    try {
      assert.equal(readCheckServe(root), null)
      writeCheckServe(root, { port: 4173 })
      assert.equal(readCheckServe(root).pid, process.pid)
      writeFileSync(join(root, '.verify-screen/check-serve.json'), JSON.stringify({ pid: 2 ** 22 + 12345, port: 4173 }))
      assert.equal(readCheckServe(root), null, 'a dead process')
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})

describe('in the browser', () => {
  let browser
  before(async () => {
    browser = await requirePlaywright().chromium.launch()
  })
  after(async () => browser?.close())

  // A block at the bottom that reads only when it comes near the screen, like the Học page's curated decks (defect 2026-12-11-home-curated-...).
  const LAZY = (where) => `<body style="margin:0">${where === 'inner' ? '<main id="scroller" style="height:100vh;overflow-y:auto">' : '<main>'}
    <div style="height:3000px">top</div><section id="lazy">Đang tải…</section>${'</main>'}
    <script>
      new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) document.getElementById('lazy').textContent = 'Đã đọc' }).observe(document.getElementById('lazy'))
    </script></body>`

  it('revealLazyBlocks walks the page to its bottom so a lazy block reads, then leaves the page at its top', async () => {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } })
    await page.setContent(LAZY('document'))
    assert.equal(await page.textContent('#lazy'), 'Đang tải…', 'nothing reads before the walk')
    const walked = await revealLazyBlocks(page)
    assert.equal(await page.textContent('#lazy'), 'Đã đọc')
    assert.equal(await page.evaluate(() => window.scrollY), 0, 'back at the top for the first-view measures')
    assert.ok(walked[0] >= 4, `screens walked: ${walked}`)
    await page.close()
  })

  it('revealLazyBlocks walks a tall inner scroller too, and leaves a page that does not scroll alone', async () => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    await page.setContent(LAZY('inner'))
    await revealLazyBlocks(page)
    assert.equal(await page.textContent('#lazy'), 'Đã đọc')
    assert.equal(await page.evaluate(() => document.getElementById('scroller').scrollTop), 0)
    await page.setContent('<p>short</p>')
    assert.deepEqual(await revealLazyBlocks(page), [])
    await page.close()
  })

  it('settle waits until the DOM has been quiet for the window, and stops at the cap when it never is', async () => {
    const page = await browser.newPage()
    await page.setContent('<p id="p">0</p>')
    await page.evaluate(() => { let n = 0; const timer = setInterval(() => { document.getElementById('p').textContent = String(++n); if (n === 6) clearInterval(timer) }, 50) })
    const quiet = await settle(page, { quietMs: 250, maxMs: 4000 })
    assert.equal(await page.textContent('#p'), '6')
    assert.equal(quiet.settled, true)
    assert.ok(quiet.ms >= 250 && quiet.ms < 1500, `${quiet.ms} ms`)
    await page.evaluate(() => setInterval(() => { document.getElementById('p').textContent += '.' }, 40))
    const busy = await settle(page, { quietMs: 250, maxMs: 600 })
    assert.equal(busy.settled, false)
    assert.ok(busy.ms >= 590 && busy.ms < 1200, `${busy.ms} ms`)
    await page.close()
  })

  it('settle waits while something is marked busy', async () => {
    const page = await browser.newPage()
    await page.setContent('<div aria-busy="true" id="b"></div>')
    await page.evaluate(() => setTimeout(() => document.getElementById('b').setAttribute('aria-busy', 'false'), 500))
    const result = await settle(page, { quietMs: 100, maxMs: 3000 })
    assert.ok(result.ms >= 500, `${result.ms} ms`)
    await page.close()
  })

  it('settle waits until #launch is hidden and #root is no longer inert', async () => {
    const page = await browser.newPage()
    await page.setContent('<div id="launch">Splash</div><div id="root" inert><p role="alert">Error</p></div>')
    await page.evaluate(() => setTimeout(() => { document.getElementById('launch').hidden = true; document.getElementById('root').removeAttribute('inert') }, 500))
    const result = await settle(page, { quietMs: 100, maxMs: 3000 })
    assert.equal(result.settled, true)
    assert.ok(result.ms >= 500, `${result.ms} ms`)
    await page.close()
  })

  it('backendCallName names an RPC by its name and a table read as table:<name>, anything else not at all', () => {
    assert.equal(backendCallName('https://x.supabase.co/rest/v1/rpc/fc_media_list_media_page'), 'fc_media_list_media_page')
    assert.equal(backendCallName('https://x.supabase.co/rest/v1/languages?select=id%2Cname&kind=eq.language'), 'table:languages')
    assert.equal(backendCallName('https://x.supabase.co/functions/v1/media'), undefined)
  })

  it('cutBackend refuses the HTTP calls and closes the WebSockets of Supabase and PowerSync', async () => {
    const context = await browser.newContext()
    const cut = await cutBackend(context)
    const page = await context.newPage()
    const closed = await page.evaluate(() => new Promise((done) => {
      const socket = new WebSocket('wss://example.powersync.journeyapps.com/sync/stream')
      socket.onclose = () => done(true)
      socket.onerror = () => {}
    }))
    assert.equal(closed, true)
    assert.equal(cut.socketsClosed, 1)
    await context.close()
  })

  // Some Chromium versions turn `(pointer: coarse)` off after a full-page screenshot on a touch context, until the next load (defect
  // 2026-12-10-playwright-fullpage-shot-drops-coarse-pointer); Chromium 159 no longer does. The test turns touch off itself, so it does not
  // depend on the browser having that bug (defect 2026-12-22-pointer-test-relied-on-chromium-bug).
  it('pointerMatches tells a phone page that lost its coarse pointer; a load brings it back', async () => {
    const context = await browser.newContext(contextOptions({ width: 360 }))
    await context.route('http://pointer.test/', (route) => route.fulfill({ contentType: 'text/html', body: '<p style="height:2000px">tall</p>' }))
    const page = await context.newPage()
    await page.goto('http://pointer.test/')
    assert.equal(await pointerMatches(page, 360), true)
    const devtools = await context.newCDPSession(page)
    await devtools.send('Emulation.setTouchEmulationEnabled', { enabled: false })
    assert.equal(await pointerMatches(page, 360), false)
    await page.goto('http://pointer.test/')
    assert.equal(await pointerMatches(page, 360), true)
    await context.close()
    const desktop = await browser.newContext(contextOptions({ width: 1440 }))
    const wide = await desktop.newPage()
    assert.equal(await pointerMatches(wide, 1440), true)
    await desktop.close()
  })

  it('applyMode switches the colour scheme of an open page and reports whether the page followed it', async () => {
    const page = await browser.newPage()
    await page.setContent('<script>const q = matchMedia("(prefers-color-scheme: dark)"); const sync = () => document.documentElement.classList.toggle("dark", q.matches); sync(); q.addEventListener("change", sync)</script>')
    assert.deepEqual(await applyMode(page, 'dark'), { mode: 'dark', followed: true, reloaded: false })
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('dark')), true)
    assert.deepEqual(await applyMode(page, 'light'), { mode: 'light', followed: true, reloaded: false })
    await page.close()
  })
})

// Defect 2026-12-12-verify-screen-sync-worker-escapes-backend-cut: PowerSync syncs from a SharedWorker, whose requests context.route never
// sees, so a signed-in run opened connections to the real PowerSync. The measuring browser runs behind a closed proxy on loopback instead.
describe('the measuring browser cannot reach the network', () => {
  it('every launch goes through a closed proxy on loopback and bypasses only loopback', async () => {
    const { browserLaunchOptions, CLOSED_PROXY } = await import('./browser-check.mjs')
    assert.equal(CLOSED_PROXY, 'http://127.0.0.1:1')
    assert.deepEqual(browserLaunchOptions(), { proxy: { server: 'http://127.0.0.1:1', bypass: '127.0.0.1,localhost' } })
    // A static host a page needs (the SP concepts load their fonts from cdn.jsdelivr.net) goes direct; a backend host never does.
    assert.deepEqual(browserLaunchOptions({ allowHosts: ['cdn.jsdelivr.net'] }).proxy, { server: 'http://127.0.0.1:1', bypass: '127.0.0.1,localhost,cdn.jsdelivr.net' })
    assert.throws(() => browserLaunchOptions({ allowHosts: ['abc.powersync.journeyapps.com'] }), /backend/)
    assert.throws(() => browserLaunchOptions({ allowHosts: ['zrzibcjffwozemjlmdcp.supabase.co'] }), /backend/)
    // Guard (Reviewer PR #772): every launch of a non-test script in scripts/ and in the SP suite goes through browserLaunchOptions, unless exempt
    // below with its reason. Scripts that sign in by hand (verify-home, verify-fill-keyboard, the SP suite) never called cutBackend.
    const EXEMPT = { 'scripts/brand-icons.mjs': 'draws the brand icons from local SVG files; opens no page of the app' }
    const dirs = ['scripts', 'docs/process/ui-exemplars/client/tools/sp']
    const launchers = dirs.flatMap((dir) => readdirSync(join(ROOT, dir)).filter((name) => /\.[cm]?js$/.test(name) && !/\.test\.[cm]?js$/.test(name) && name !== 'browser-check.mjs').map((name) => `${dir}/${name}`))
      .filter((file) => /chromium\.launch\(/.test(readFileSync(join(ROOT, file), 'utf8')))
    assert.ok(launchers.includes('scripts/verify-screen.mjs'), launchers.join(', '))
    const bare = launchers.filter((file) => !(file in EXEMPT)).filter((file) => [...readFileSync(join(ROOT, file), 'utf8').matchAll(/chromium\.launch\(([^)]*)\)/g)].some((match) => !match[1].startsWith('browserLaunchOptions(')))
    assert.deepEqual(bare, [], 'chromium.launch without browserLaunchOptions(): the sync worker of a signed-in page reaches the real PowerSync')
    for (const file of Object.keys(EXEMPT)) assert.ok(launchers.includes(file), `${file} is exempt but launches no browser: drop it from EXEMPT`)
  })

  it('a shared worker request that context.route never sees goes to that proxy, never straight out; loopback does not', async () => {
    const { browserLaunchOptions } = await import('./browser-check.mjs')
    const { createServer } = await import('node:net')
    const http = await import('node:http')
    const proxied = []
    const proxy = createServer((socket) => {
      socket.on('error', () => {})
      socket.once('data', (chunk) => { proxied.push(chunk.toString('latin1').split('\r\n')[0]); setTimeout(() => socket.end('HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\n\r\n'), 200) })
    })
    const app = http.createServer((request, response) => {
      if (request.url === '/worker.js') {
        response.writeHead(200, { 'content-type': 'text/javascript' })
        response.end("onconnect = (event) => { const port = event.ports[0]; fetch('https://sync.example.invalid/stream').then(() => port.postMessage('ok'), () => port.postMessage('failed')) }")
        return
      }
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      response.end("<p id=out>…</p><script>const w = new SharedWorker('/worker.js'); w.port.onmessage = (e) => { document.getElementById('out').textContent = e.data }; w.port.start()</script>")
    })
    await new Promise((done) => proxy.listen(0, '127.0.0.1', done))
    await new Promise((done) => app.listen(0, '127.0.0.1', done))
    let browser
    try {
      browser = await requirePlaywright().chromium.launch(browserLaunchOptions({ proxyServer: `http://127.0.0.1:${proxy.address().port}` }))
      const context = await browser.newContext()
      const counters = await cutBackend(context)
      let routed = 0
      await context.route(/sync\.example\.invalid/, (route) => { routed += 1; return route.abort() })
      const page = await context.newPage()
      await page.goto(`http://127.0.0.1:${app.address().port}/`)
      await page.waitForFunction(() => document.getElementById('out').textContent !== '…')
      assert.equal(await page.textContent('#out'), 'failed')
      assert.equal(routed + counters.requestsCut, 0, 'the shared worker request is not routed: only the proxy stops it')
      assert.deepEqual(proxied, ['CONNECT sync.example.invalid:443 HTTP/1.1'], 'the only connection past loopback is the worker one, to the proxy')
    } finally {
      await browser?.close()
      proxy.close()
      app.close()
    }
  })
})
