// Layout guard of the ebook components: renders every registered volume with synthetic content in real Chromium and applies the reading rules of
// tools/ebook-pipeline/reading-rules.mjs, so a misalignment fails the gate before a chapter is deployed. No backend, no login, no book content.
//   node packages/ebook-templates/tests/layout/layout-check.mjs [--book korean-general/book-1] [--shots DIR]
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { APP_DIR, browserLaunchOptions, requirePlaywright } from '../../../../scripts/browser-check.mjs'
import { collectReadingReport, READING_RULES } from '../../../../tools/ebook-pipeline/reading-rules.mjs'

import { LAYOUT_BOOKS } from './books.mjs'
import { collectStateStyles } from './state-styles.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '../../../..')
const BOOKS = LAYOUT_BOOKS
const WIDTHS = [360, 1440]
/** Cards per row are the last resort: only the tables that stay too wide after shrinking may use them, and only on a phone. */
const STACKED = { 360: ['lay-column-groups', 'lay-chart'], 1440: [] }

/** One broken layout per rule: a rule that stops finding its own example would let everything pass. */
const BROKEN = `<body style="margin:0;font:14px/20px sans-serif"><div data-page-id="broken" style="width:600px">
  <div style="width:100px;overflow-x:auto"><table style="border-collapse:collapse;width:110px;table-layout:fixed"><tr><td style="padding:0;width:20px">aa bb cc dd ee ff gg</td><td></td></tr></table></div>
  <div style="width:100px;overflow-x:auto"><table style="width:200px"><tr><td>wide</td></tr></table></div>
  <div data-choice-layout="binary-compact"><div data-numbered-row style="display:flex"><span style="width:36px;text-align:center">(1)</span><div>question</div></div><div><button>O</button></div></div>
  <div style="display:flex;align-items:flex-start"><figure style="margin:0;height:50px;width:50px">a</figure><figure style="margin:0;height:80px;width:50px"><figcaption>ⓐ · ⓐ cake</figcaption></figure></div>
  <div data-numbered-row style="display:flex;align-items:flex-start"><span>(1)</span><div><img width="40" height="40" src="data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA="></div></div>
  <div style="display:flex"><span data-item-group-number>(1)</span><div style="padding-top:16px">text</div></div>
  <div style="width:80px"><span style="display:inline-block;border-radius:999px;background:#c04">long title here</span></div>
  <div style="width:30px">aa -은가</div>
</div></body>`

function argOf(name) {
  const index = process.argv.indexOf(name)
  return index === -1 ? undefined : process.argv[index + 1]
}

const books = argOf('--book') === undefined ? BOOKS : [argOf('--book')]
const shots = argOf('--shots')
const app = createRequire(join(APP_DIR, 'package.json'))
const load = async (name) => import(pathToFileURL(app.resolve(name)).href)

const { chromium } = requirePlaywright()
if (!existsSync(chromium.executablePath())) {
  console.error('layout guard: Chromium is not installed; run `pnpm --filter @memox/web exec playwright install chromium`.')
  process.exit(1)
}

const [{ createServer }, { default: react }, { default: tailwindcss }] = await Promise.all([load('vite'), load('@vitejs/plugin-react'), load('@tailwindcss/vite')])
const cacheDir = mkdtempSync(join(tmpdir(), 'ebook-layout-'))
const server = await createServer({
  configFile: false,
  root: HERE,
  cacheDir,
  logLevel: 'error',
  plugins: [react(), tailwindcss()],
  optimizeDeps: { include: ['react', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'zod'] },
  server: { host: '127.0.0.1', port: 0, hmr: false, watch: null, fs: { allow: [REPO] } },
})
const failures = []
let browser
try {
  await server.listen()
  const origin = `http://127.0.0.1:${String(server.httpServer.address().port)}`
  browser = await chromium.launch(browserLaunchOptions())

  const sample = await browser.newPage()
  await sample.setContent(BROKEN)
  const caught = new Set((await sample.evaluate(collectReadingReport)).map((entry) => entry.rule))
  for (const rule of READING_RULES) if (!caught.has(rule)) failures.push(`rule ${rule} no longer finds its own broken example`)
  await sample.close()

  if (shots !== undefined) mkdirSync(shots, { recursive: true })
  for (const book of books) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', colorScheme: 'light' })
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto(`${origin}/?book=${encodeURIComponent(book)}`)
    await page.waitForSelector('[data-page-id="layout-guard"]', { timeout: 60_000 }).catch(() => undefined)
    if (errors.length > 0) throw new Error(`${book}: ${errors.join(' | ')}`)
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 })
      await page.evaluate(async () => {
        for (const img of document.images) img.loading = 'eager'
        await Promise.all([document.fonts.ready, ...[...document.images].map((img) => img.decode().catch(() => undefined))])
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      })
      const report = await page.evaluate(collectReadingReport)
      for (const entry of report) failures.push(`${book} ${String(width)}px ${entry.rule} ${entry.page}: ${String(entry.delta)} "${entry.text}"`)
      const stacked = await page.evaluate(() => [...document.querySelectorAll('[data-page-id="layout-guard"] [data-table-fit="stacked"]')].map((el) => el.closest('[data-block]').dataset.block))
      if (stacked.join() !== STACKED[width].join()) failures.push(`${book} ${String(width)}px tables shown as cards: ${stacked.join(', ') || 'none'} (expected ${STACKED[width].join(', ') || 'none'})`)
      if (book.startsWith('sejong/')) {
        const sjIssues = await page.evaluate(() => {
          const out = []
          for (const pg of document.querySelectorAll('[data-page-id^="sj-lay-"]')) {
            const pid = pg.getAttribute('data-page-id') ?? ''
            const sheet = pg.querySelector('.sj-sheet-card') ?? pg.querySelector('.sj-page-opener')
            const sRect = sheet ? sheet.getBoundingClientRect() : pg.getBoundingClientRect()
            for (const ctrl of pg.querySelectorAll('input, textarea, button')) {
              const r = ctrl.getBoundingClientRect()
              if (r.width < 2 || r.height < 2) continue
              ctrl.scrollIntoView({ block: 'center', inline: 'nearest' })
              const nr = ctrl.getBoundingClientRect()
              const hit = document.elementFromPoint(nr.left + nr.width / 2, nr.top + nr.height / 2)
              if (!hit || (hit !== ctrl && !ctrl.contains(hit) && !(hit instanceof HTMLLabelElement && hit.control === ctrl))) {
                out.push(`${pid} HIT <${ctrl.tagName.toLowerCase()}> "${(ctrl.getAttribute('aria-label') || ctrl.textContent || '').trim().slice(0, 24)}"`)
              }
            }
            const boxes = []
            const walker = document.createTreeWalker(pg, NodeFilter.SHOW_TEXT)
            while (walker.nextNode()) {
              const node = walker.currentNode
              if (!node.textContent || !node.textContent.trim()) continue
              const el = node.parentElement
              if (!el || el.closest('.sr-only, [aria-hidden="true"]')) continue
              const st = getComputedStyle(el)
              if (st.display === 'none' || st.visibility === 'hidden' || Number.parseFloat(st.fontSize) < 2) continue
              const range = document.createRange()
              range.selectNodeContents(node)
              for (const r of range.getClientRects()) {
                if (r.width < 2 || r.height < 2) continue
                if (sheet && sheet.contains(el)) {
                  if (r.left < sRect.left - 3 || r.right > sRect.right + 3 || r.bottom > sRect.bottom + 3) {
                    out.push(`${pid} OUT "${node.textContent.trim().slice(0, 24)}"`)
                  }
                }
                boxes.push({ el, text: node.textContent.trim().slice(0, 20), r })
              }
            }
            for (let i = 0; i < boxes.length; i += 1) {
              for (let j = i + 1; j < boxes.length; j += 1) {
                const a = boxes[i]
                const b = boxes[j]
                if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue
                const padA = Math.min(3, a.r.height * 0.14)
                const padB = Math.min(3, b.r.height * 0.14)
                const ow = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left)
                const oh = Math.min(a.r.bottom - padA, b.r.bottom - padB) - Math.max(a.r.top + padA, b.r.top + padB)
                if (ow >= 2 && oh >= 2) out.push(`${pid} OVERLAP "${a.text}" x "${b.text}"`)
              }
            }
            for (const cgItem of pg.querySelectorAll('[data-sj-char-grid-item="sjl-cg2"], [data-sj-char-grid-item="sjl-cg3"]')) {
              const id = cgItem.getAttribute('data-sj-char-grid-item') ?? ''
              for (const cell of cgItem.querySelectorAll('.sj-cg-cell, .sj-cg-punct, .sj-cg-core input')) {
                const cr = cell.getBoundingClientRect()
                if (cr.width > 0 && cr.right > sRect.right - 4) out.push(`${pid} GRID-OUT ${id} +${String(Math.round(cr.right - sRect.right))}px`)
              }
            }
          }
          return out
        })
        for (const issue of sjIssues) failures.push(`${book} ${String(width)}px ${issue}`)
      }
      if (shots !== undefined) await page.locator('[data-page-id="layout-guard"]').screenshot({ path: join(shots, `${book.replaceAll('/', '-')}-${String(width)}.png`) })
    }
    failures.push(...(await collectStateStyles(page, book)))
    await page.close()
    if (book.startsWith('sejong/')) {
      const cCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', colorScheme: 'light', contrast: 'more' })
      const cPage = await cCtx.newPage()
      await cPage.goto(`${origin}/?book=${encodeURIComponent(book)}`)
      await cPage.waitForSelector('[data-page-id="layout-guard"]', { timeout: 60_000 })
      // The pages after the first are drawn a moment later: wait for the choices this check measures, and report them missing only once they had their time.
      await cPage.waitForSelector('[data-page-id^="sj-lay-"] [data-fill-choice] .eb-choice-btn', { state: 'attached', timeout: 15_000 }).catch(() => undefined)
      await cPage.evaluate(async () => { await document.fonts.ready; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))) })
      const cIssues = await cPage.evaluate(() => {
        const parse = (s) => (s.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number)
        const lum = ([r, g, b]) => [r, g, b].map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0)
        const ratio = (a, b) => { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05) }
        const idle = [...document.querySelectorAll('[data-page-id^="sj-lay-"] [data-fill-choice] .eb-choice-btn:not([data-choice-selected]):not([data-choice-correct-revealed])')]
        if (idle.length < 2) return ['CONTRAST missing idle choices']
        return idle.flatMap((el, i) => {
          const cs = getComputedStyle(el)
          const r = ratio(parse(cs.color), parse(cs.backgroundColor))
          return r < 4.5 ? [`CONTRAST choice#${String(i)} ${cs.color} on ${cs.backgroundColor} = ${r.toFixed(2)}:1 < 4.5`] : []
        })
      })
      for (const issue of cIssues) failures.push(`${book} contrast-more ${issue}`)
      await cCtx.close()
      for (const [w, touch, min] of [[640, false, 24], [768, false, 24], [640, true, 44], [768, true, 44]]) {
        const tCtx = await browser.newContext({ viewport: { width: w, height: 1400 }, hasTouch: touch, reducedMotion: 'reduce', colorScheme: 'light' })
        const tPage = await tCtx.newPage()
        await tPage.goto(`${origin}/?book=${encodeURIComponent(book)}`)
        await tPage.waitForSelector('[data-page-id="layout-guard"]', { timeout: 60_000 })
        await tPage.evaluate(async () => { await document.fonts.ready; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))) })
        const tIssues = await tPage.evaluate((need) => {
          const bad = []
          for (const pg of document.querySelectorAll('[data-page-id^="sj-lay-"]')) {
            const pid = pg.getAttribute('data-page-id') ?? ''
            for (const el of pg.querySelectorAll('.sj-page input, .sj-page button, .sj-page [role="button"], .sj-page a[href]')) {
              if (el.disabled) continue
              el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
              const r = el.getBoundingClientRect()
              if (r.width === 0) continue
              const cx = r.left + r.width / 2, cy = r.top + r.height / 2
              const hit = (x, y) => { const h = document.elementFromPoint(x, y); return !!h && (h === el || el.contains(h) || (h.closest('label') && h.closest('label').contains(el))) }
              let u = 0, d = 0, l = 0, g = 0
              while (u < 40 && hit(cx, cy - u - 1)) u += 1
              while (d < 40 && hit(cx, cy + d + 1)) d += 1
              while (l < 60 && hit(cx - l - 1, cy)) l += 1
              while (g < 60 && hit(cx + g + 1, cy)) g += 1
              const hw = l + g + 1, hh = u + d + 1
              if (hw < need || hh < need) bad.push(`${pid} TARGET <${el.tagName.toLowerCase()}> ${String(hw)}x${String(hh)} < ${String(need)}`)
            }
          }
          return bad
        }, min)
        for (const issue of tIssues) failures.push(`${book} ${String(w)}px ${touch ? 'touch' : 'mouse'} ${issue}`)
        await tCtx.close()
      }
    }
  }
} finally {
  await browser?.close()
  await server.close()
  rmSync(cacheDir, { recursive: true, force: true })
}

if (failures.length > 0) {
  console.error(`ebook layout guard: ${String(failures.length)} problem(s)`)
  for (const failure of failures) console.error(`  ✗ ${failure}`)
  process.exit(1)
}
console.log(`ebook layout guard OK: ${String(books.length)} volume(s) × ${WIDTHS.join('/')}px, ${String(READING_RULES.length)} rules`)
