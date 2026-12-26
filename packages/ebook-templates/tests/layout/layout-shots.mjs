// Pictures and DOM of the layout harness on a PRODUCTION build (vite build + preview): the proof that a refactor of a series or of
// Core left every book as it was (docs/plans/ebook-guard-debt-wbs.md, section 4). Not part of the gate; it writes outside git.
//   pnpm --filter @memox/ebook-templates run shots --out <dir> [--books a,b] [--widths 360,1440] [--order normal|reversed|both]
//   pnpm --filter @memox/ebook-templates run shots --compare <before> <after> [--books a,b] [--order normal|reversed|both]
//   pnpm --filter @memox/ebook-templates run shots --compare-orders <dir> [--books a,b]
//   pnpm --filter @memox/ebook-templates run shots --equivalent <pairs.json> --out <dir> [--reuse]
// A run draws every book in light and dark, at every width, with the stylesheets in the order the build loads them (normal) and
// with the stylesheets in the opposite order (reversed): the lazy chunk of a book ahead of Core, a palette ahead of its series.
// --equivalent reads [{ "book", "before", "after" }] and checks that both selectors pick the very same elements of that book.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { APP_DIR, browserLaunchOptions, requirePlaywright } from '../../../../scripts/browser-check.mjs'

import { LAYOUT_BOOKS } from './books.mjs'
import { compareOrders, compareShotIndexes, shotKey } from './shot-index.ts'
import { reverseStylesheets } from './state-styles.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const CWD = process.env.INIT_CWD ?? process.cwd()
const args = process.argv.slice(2)
const has = (name) => args.includes(name)
const valuesOf = (name, count = 1) => (has(name) ? args.slice(args.indexOf(name) + 1, args.indexOf(name) + 1 + count) : undefined)
const listOf = (name) => valuesOf(name)?.[0]?.split(',').filter(Boolean)
const fail = (message) => {
  console.error(`layout shots: ${message}`)
  process.exit(2)
}

const books = listOf('--books')
const orderArg = valuesOf('--order')?.[0]
if (orderArg !== undefined && !['normal', 'reversed', 'both'].includes(orderArg)) fail(`--order is normal, reversed or both, not "${orderArg}"`)
const readIndex = (dir) => {
  const file = join(resolve(CWD, dir), 'index.json')
  if (!existsSync(file)) fail(`no index.json in ${dir}; take the pictures first with --out ${dir}`)
  return JSON.parse(readFileSync(file, 'utf8'))
}

if (has('--compare')) {
  const [beforeDir, afterDir] = valuesOf('--compare', 2)
  if (afterDir === undefined || afterDir.startsWith('--')) fail('--compare takes two folders')
  const order = orderArg === 'both' ? undefined : (orderArg ?? 'normal')
  const before = readIndex(beforeDir)
  const { changed, missing, added } = compareShotIndexes(before, readIndex(afterDir), { books, order })
  for (const [label, keys] of [['changed', changed], ['only in the first run', missing], ['only in the second run', added]]) for (const key of keys) console.log(`${label}: ${key}`)
  const compared = Object.keys(before).filter((key) => (books === undefined || books.includes(key.split('|')[0])) && (order === undefined || key.split('|')[2] === order))
  const differences = changed.length + missing.length + added.length
  if (differences > 0) fail(`${String(differences)} of ${String(compared.length)} differ (pictures: <dir>/png, DOM: <dir>/dom)`)
  const doms = compared.filter((key) => key.endsWith('|dom')).length
  console.log(`layout shots: OK: ${String(compared.length - doms)} pictures and ${String(doms)} DOM trees identical`)
  process.exit(0)
}

if (has('--compare-orders')) {
  const index = readIndex(valuesOf('--compare-orders')[0])
  const differing = compareOrders(index, books)
  for (const key of differing) console.log(`depends on the order of the stylesheets: ${key}`)
  const total = Object.keys(index).filter((key) => key.split('|')[2] === 'normal' && (books === undefined || books.includes(key.split('|')[0]))).length
  if (differing.length > 0) fail(`${String(differing.length)} of ${String(total)} differ between the two orders`)
  console.log(`layout shots: OK: ${String(total)} pictures and DOM trees are the same in both orders`)
  process.exit(0)
}

const outArg = valuesOf('--out')?.[0]
if (outArg === undefined) fail('give --out <dir> (for example .verify-screen/ebook-shots/before), or --compare, or --compare-orders')
const outDir = resolve(CWD, outArg)
const distDir = join(outDir, 'dist')
const widths = (listOf('--widths') ?? ['360', '1440']).map(Number)
const orders = orderArg === 'both' || orderArg === undefined ? ['normal', 'reversed'] : [orderArg]
const pairsFile = valuesOf('--equivalent')?.[0]

const app = createRequire(join(APP_DIR, 'package.json'))
const load = async (name) => import(pathToFileURL(app.resolve(name)).href)
const [{ build, preview }, { default: react }, { default: tailwindcss }] = await Promise.all([load('vite'), load('@vitejs/plugin-react'), load('@tailwindcss/vite')])
if (!(has('--reuse') && existsSync(join(distDir, 'index.html')))) {
  rmSync(distDir, { recursive: true, force: true })
  await build({ configFile: false, root: HERE, logLevel: 'error', plugins: [react(), tailwindcss()], build: { outDir: distDir, emptyOutDir: true, minify: false, chunkSizeWarningLimit: 100000 } })
}
const server = await preview({ configFile: false, root: HERE, logLevel: 'error', build: { outDir: distDir }, preview: { host: '127.0.0.1', port: 0 } })
const origin = `http://127.0.0.1:${String(server.httpServer.address().port)}`
const { chromium } = requirePlaywright()
const browser = await chromium.launch(browserLaunchOptions())

/**
 * Fonts and pictures in, then the HTML of the book unchanged over three looks in a row: the renderer mounts its pages in batches, and a
 * chart or a table that measures its box draws itself again some frames after the window changes width.
 */
async function settle(page) {
  await page.evaluate(async () => {
    for (const img of document.images) img.loading = 'eager'
    await Promise.all([document.fonts.ready, ...[...document.images].map((img) => img.decode().catch(() => undefined))])
    window.__shotStill = { html: '', looks: 0 }
  })
  await page.waitForFunction(
    () => {
      const html = [...document.querySelectorAll('[data-ebook-root]')].map((root) => root.outerHTML).join('')
      const still = window.__shotStill
      still.looks = html !== '' && html === still.html ? still.looks + 1 : 0
      still.html = html
      return still.looks >= 3
    },
    undefined,
    { polling: 250, timeout: 60_000 },
  )
  await page.evaluate(async () => {
    await Promise.all([document.fonts.ready, ...[...document.images].map((img) => img.decode().catch(() => undefined))])
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  })
}

async function openBook(book, scheme, order) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', colorScheme: scheme, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(`${origin}/?book=${encodeURIComponent(book)}`)
  if (scheme === 'dark') await page.evaluate(() => document.documentElement.classList.add('dark'))
  await page.waitForSelector('[data-page-id="layout-guard"]', { timeout: 60_000 })
  await settle(page)
  if (errors.length > 0) throw new Error(`${book}: ${errors.join(' | ')}`)
  if (order === 'reversed') {
    const sheets = await reverseStylesheets(page)
    if (sheets.before.length < 2) throw new Error(`${book}: one stylesheet only, so there is no order to reverse`)
    if (scheme === 'light') console.log(`${book}: stylesheets ${sheets.before.join(', ')}; reversed to ${sheets.after.join(', ')}`)
  }
  return page
}

const sha = (data) => createHash('sha256').update(data).digest('hex')
const fileName = (key) => key.replaceAll('/', '-').replaceAll('|', '__')

async function takePictures() {
  const index = {}
  for (const folder of ['png', 'dom']) {
    rmSync(join(outDir, folder), { recursive: true, force: true })
    mkdirSync(join(outDir, folder), { recursive: true })
  }
  for (const book of books ?? LAYOUT_BOOKS) {
    for (const scheme of ['light', 'dark']) {
      for (const order of orders) {
        const page = await openBook(book, scheme, order)
        for (const width of widths) {
          await page.setViewportSize({ width, height: 900 })
          await settle(page)
          const domKey = shotKey({ book, scheme, order, width, id: 'dom' })
          const dom = await page.evaluate(() => [...document.querySelectorAll('[data-ebook-root]')].map((root) => root.outerHTML).join('\n'))
          writeFileSync(join(outDir, 'dom', `${fileName(domKey)}.html`), dom.replaceAll('><', '>\n<'))
          index[domKey] = sha(dom)
          const ids = await page.evaluate(() => [...document.querySelectorAll('[data-page-id]')].map((el) => el.getAttribute('data-page-id')))
          for (const id of ids) {
            const key = shotKey({ book, scheme, order, width, id })
            const png = await page.locator(`[data-page-id="${id}"]`).first().screenshot({ path: join(outDir, 'png', `${fileName(key)}.png`), animations: 'disabled' })
            index[key] = sha(png)
          }
        }
        await page.close()
      }
    }
    console.log(`${book}: done`)
  }
  writeFileSync(join(outDir, 'index.json'), `${JSON.stringify(index, null, 1)}\n`)
  console.log(`layout shots: ${String(Object.keys(index).length)} pictures and DOM trees in ${outDir}`)
  return 0
}

/** Pseudo-elements and the states a still page is never in say nothing about which elements a selector picks. */
const STATE = '(?:hover|focus-visible|focus-within|focus|active|disabled|checked)'
const STATELESS = new RegExp(`:not\\(\\s*:${STATE}\\s*\\)|::(?:before|after|marker|placeholder|selection)|:${STATE}(?![\\w-])`, 'g')

async function checkEquivalent() {
  const pairs = JSON.parse(readFileSync(resolve(CWD, pairsFile), 'utf8'))
  let different = 0
  let empty = 0
  for (const book of [...new Set(pairs.map((pair) => pair.book))]) {
    const page = await openBook(book, 'light', 'normal')
    const mine = pairs.filter((pair) => pair.book === book).map((pair) => ({ ...pair, beforeQuery: pair.before.replace(STATELESS, ''), afterQuery: pair.after.replace(STATELESS, '') }))
    const results = await page.evaluate((list) => {
      const pick = (selector) => {
        try {
          return [...document.querySelectorAll(selector)]
        } catch {
          return null
        }
      }
      return list.map(({ beforeQuery, afterQuery }) => {
        const was = pick(beforeQuery)
        const is = pick(afterQuery)
        if (was === null || is === null) return { state: 'invalid', was: was?.length ?? -1, is: is?.length ?? -1 }
        const same = was.length === is.length && was.every((element, idx) => element === is[idx])
        return { state: !same ? 'different' : was.length === 0 ? 'empty' : 'same', was: was.length, is: is.length }
      })
    }, mine)
    results.forEach((result, idx) => {
      if (result.state === 'same') return
      if (result.state === 'empty') empty += 1
      else different += 1
      console.log(`${result.state} (${String(result.was)} → ${String(result.is)}) ${book}: ${mine[idx].before}${mine[idx].before === mine[idx].after ? '' : `  ⇒  ${mine[idx].after}`}`)
    })
    await page.close()
  }
  const report = `${String(pairs.length)} pairs, ${String(pairs.length - different - empty)} pick the same elements, ${String(empty)} pick nothing in the harness, ${String(different)} differ`
  if (different > 0) console.error(`layout shots: FAILED: ${report}`)
  else console.log(`layout shots: OK: ${report}`)
  return different > 0 ? 1 : 0
}

let code = 1
try {
  mkdirSync(outDir, { recursive: true })
  code = pairsFile === undefined ? await takePictures() : await checkEquivalent()
} finally {
  await browser.close()
  await new Promise((done) => server.httpServer.close(done))
}
process.exit(code)
