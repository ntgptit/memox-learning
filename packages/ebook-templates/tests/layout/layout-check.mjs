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

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '../../../..')
const BOOKS = ['korean-general/book-1', 'korean-general/book-2', 'korean-general/book-3', 'korean-general/book-4', 'korean-general/book-5', 'korean-general/book-6', 'topik/topik-2-recipe']
const WIDTHS = [360, 1440]
/** Cards per row are the last resort: only the tables that stay too wide after shrinking may use them, and only on a phone. */
const STACKED = { 360: ['lay-column-groups', 'lay-chart'], 1440: [] }
/** Cells of this book are narrow enough to keep the printed columns on a phone. */
const STACKED_OF_BOOK = { 'korean-general/book-4': { 360: ['lay-chart'], 1440: [] } }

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
      const expected = (STACKED_OF_BOOK[book] ?? STACKED)[width]
      if (stacked.join() !== expected.join()) failures.push(`${book} ${String(width)}px tables shown as cards: ${stacked.join(', ') || 'none'} (expected ${expected.join(', ') || 'none'})`)
      if (shots !== undefined) await page.locator('[data-page-id="layout-guard"]').screenshot({ path: join(shots, `${book.replaceAll('/', '-')}-${String(width)}.png`) })
    }
    await page.close()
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
