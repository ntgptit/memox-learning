// One SP case at one width and mode (docs/runbooks/screen-compare.md):
//   node run.mjs <ca> <360|1440> <light|dark> <out> [--fresh yes]
// Both sides are measured by `data-part` (parts.mjs) and paired by name; a name on one side only is a finding. Each side is shot once as a whole page
// and crop.py cuts every part from it. The concept side is cached by (screen, width, mode, hash of the concept file and of this code) in
// .verify-screen/sp-cache: the concepts do not change in M24. `--fresh yes` measures the concept again.
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { browserLaunchOptions, waitForCheckServe, watchBuild } from '../../../../../../scripts/browser-check.mjs'
import { BASE, CONCEPT_DIR, DSF, REPO, assertPointer, chromium, contextFor, openConcept, openReal } from './lib.mjs'
import { collectParts, conceptCacheKey, pairParts } from './parts.mjs'
import { CASES } from './specs.mjs'

const [caseId, widthArg, mode, outRoot, freshFlag, freshValue] = process.argv.slice(2)
const spec = CASES[caseId]
if (spec === undefined || !['360', '1440'].includes(widthArg) || !['light', 'dark'].includes(mode) || !outRoot) {
  console.error(`Dùng: node run.mjs <ca> <360|1440> <light|dark> <out> [--fresh yes]; ca: ${Object.keys(CASES).join(', ')}`)
  process.exit(2)
}
const width = Number(widthArg)
const fresh = freshFlag === '--fresh' && freshValue === 'yes'
const out = `${outRoot}/${caseId}-${width}-${mode}`
mkdirSync(out, { recursive: true })
const started = Date.now()
// The build this case measures; checked again before the results are written (defect 2026-12-11-verify-screen-rebuild-during-run).
const build = (await waitForCheckServe(BASE)) === null ? null : watchBuild()

// Fixed and sticky bars (top bar, tab bar) are hidden in the shot the parts are cut from, so they cover nothing; crop.py cuts them from the viewport shot.
const HIDE_FIXED = '[data-sp-fixed]{visibility:hidden !important}'
// The full-page picture for people: the fixed bars flow with the page so they do not sit over the middle of it.
const FLOW_FIXED = '[data-sp-fixed]{position:relative !important;top:auto !important;bottom:auto !important}'

/** Measures one side and writes its three shots as <side>-viewport.png, <side>-cut.png and <side>-full.png into `dir`. */
async function measure(page, side, dir) {
  await page.evaluate(() => window.scrollTo(0, 0))
  const parts = await page.evaluate(collectParts)
  await page.evaluate(() => {
    for (const element of document.body.querySelectorAll('*')) if (['fixed', 'sticky'].includes(getComputedStyle(element).position)) element.setAttribute('data-sp-fixed', '')
  })
  await page.screenshot({ path: `${dir}/${side}-viewport.png` })
  await page.screenshot({ path: `${dir}/${side}-cut.png`, fullPage: true, style: HIDE_FIXED })
  await page.screenshot({ path: `${dir}/${side}-full.png`, fullPage: true, style: FLOW_FIXED })
  return parts
}

// The concept files load their fonts from cdn.jsdelivr.net (a static CDN, not a backend): that host goes direct, every other one is closed.
const browser = await chromium.launch(browserLaunchOptions({ allowHosts: ['cdn.jsdelivr.net'] }))
const meta = { dsf: DSF }

async function conceptSide() {
  const code = ['run.mjs', 'lib.mjs', 'parts.mjs'].map((file) => readFileSync(new URL(file, import.meta.url), 'utf8')).join('\0')
  const html = readFileSync(`${CONCEPT_DIR}/${spec.concept}${mode === 'dark' ? '-dark' : ''}.html`, 'utf8')
  const cache = `${REPO}.verify-screen/sp-cache/${conceptCacheKey({ concept: spec.concept, width, mode, html, code })}`
  if (!fresh && existsSync(`${cache}/c-parts.json`)) {
    for (const file of ['c-viewport.png', 'c-cut.png', 'c-full.png']) cpSync(`${cache}/${file}`, `${out}/${file}`)
    const cached = JSON.parse(readFileSync(`${cache}/c-parts.json`, 'utf8'))
    meta.c = { ...cached.meta, cached: true }
    return cached.parts
  }
  const context = await contextFor(browser, width, mode)
  const page = await context.newPage()
  await openConcept(page, spec.concept, mode)
  const pointer = { pointerCoarse: await assertPointer(page, width), viewport: `${width}`, mode }
  mkdirSync(cache, { recursive: true })
  const parts = await measure(page, 'c', cache)
  await context.close()
  writeFileSync(`${cache}/c-parts.json`, JSON.stringify({ meta: pointer, parts }))
  for (const file of ['c-viewport.png', 'c-cut.png', 'c-full.png']) cpSync(`${cache}/${file}`, `${out}/${file}`)
  meta.c = { ...pointer, cached: false }
  return parts
}

async function realSide() {
  const context = await contextFor(browser, width, mode)
  const page = await context.newPage()
  await openReal(page, spec.route, { teacher: spec.teacher ?? false, seed: spec.seed ?? null, anon: spec.anon ?? false, data: spec.data ?? null, reopen: spec.reopen ?? false, ...(spec.profileName === undefined ? {} : { profileName: spec.profileName }) })
  if (spec.prepare) await spec.prepare(page)
  meta.r = { pointerCoarse: await assertPointer(page, width), viewport: `${width}`, mode }
  const parts = await measure(page, 'r', out)
  await context.close()
  return parts
}

const [c, r] = await Promise.all([conceptSide(), realSide()])
await browser.close()
const buildChange = build?.changed() ?? null
if (buildChange !== null) {
  console.error(`RUN NOT VALID ${out}: ${buildChange}`)
  process.exit(3)
}
const items = pairParts(c, r)
writeFileSync(`${out}/meta.json`, JSON.stringify(meta))
writeFileSync(`${out}/data.json`, JSON.stringify(items, null, 1))
const crops = mode === 'light' ? execFileSync('python3', [new URL('crop.py', import.meta.url).pathname, out], { encoding: 'utf8' }).trim() : 'không cắt (tối: chỉ so màu)'
const missing = items.filter((item) => item.c.missing || item.r.missing).length
console.log(`done ${out}: ${items.length} phần (${c.length} ảnh đích, ${r.length} màn thật, ${missing} chỉ có ở một bên); ${crops}; concept ${meta.c.cached ? 'từ đệm' : 'đo mới'}; ${((Date.now() - started) / 1000).toFixed(1)} s`)
