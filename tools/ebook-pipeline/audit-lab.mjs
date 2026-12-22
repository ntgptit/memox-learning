// audit-lab.mjs — Offline 4-layer ebook kit auditor & side-by-side capture runner via /dev/ebook-lab (NO DB writes).
// Usage:
//   EBOOK_WORKSPACE=<dir> node tools/ebook-pipeline/audit-lab.mjs
//     --targets 1:unit-21,2:unit-10,3:unit-02
//     --base-url http://127.0.0.1:4179
//     --out <dir-outside-repo>
//     [--compare-root <dir-outside-repo>]
//     [--widths 360,1440] [--modes light,dark] [--shots yes|no]
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import {
  WORKSPACE,
  assertOutsideRepo,
  bookFromArgs,
  parseArgs,
  runMain,
} from './books.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, '..', '..')
const KINDS = ['A-odd', 'B', 'C', 'D', 'B-ext']
const PAGE_NUM_RE = /^\s*(?:tr\.\s*|p\.\s*)?(\d+)(?:\s*쪽)?\s*$/i

function parsePageNumber(label) {
  const m = PAGE_NUM_RE.exec(String(label ?? ''))
  return m ? Number(m[1]) : null
}

function resolveTargets(args) {
  if (args.targets) {
    return String(args.targets)
      .split(',')
      .map((item) => {
        const [bookNum, unit] = item.trim().split(':')
        if (!bookNum || !unit) throw new Error(`Invalid target "${item}" (expected book:unit-NN)`)
        return { book: bookFromArgs({ book: bookNum }), unit }
      })
  }
  if (args.book && args.unit) {
    return [{ book: bookFromArgs(args), unit: String(args.unit) }]
  }
  throw new Error('Pass --targets 1:unit-21,2:unit-10,3:unit-02 or --book N --unit unit-NN')
}

async function auditOneTarget(browser, grid, { book, unit, baseUrl, widths, modes, shots, outRoot, compareRoot }) {
  const unitDir = path.join(WORKSPACE, book.workDir, unit)
  const docPath = path.join(unitDir, `${unit}.document.json`)
  const enPath = path.join(unitDir, `${unit}.en.translations.json`)
  const viPath = path.join(unitDir, `${unit}.vi.translations.json`)
  const manifestPath = path.join(WORKSPACE, book.workDir, 'art', `${unit}-manifest.yaml`)
  const files = [docPath, enPath, viPath, manifestPath].filter((f) => fs.existsSync(f))
  if (!fs.existsSync(docPath)) throw new Error(`Missing document JSON: ${docPath}`)

  const doc = JSON.parse(fs.readFileSync(docPath, 'utf8').replace(/^\uFEFF/, ''))
  const pageIds = doc.pages.map((p) => p.pageId)
  const targetOut = path.join(outRoot, book.workDir, unit)
  fs.mkdirSync(targetOut, { recursive: true })

  const results = []
  const papers = {}
  let totalFails = 0
  let langSwitchOk = false

  for (const width of widths) {
    for (const mode of modes) {
      const tag = `${book.workDir}/${unit} ${width}-${mode}`
      const errors = []
      const page = await browser.newPage({
        viewport: { width, height: 900 },
        deviceScaleFactor: 1,
        reducedMotion: 'reduce',
        colorScheme: mode,
      })
      page.on('pageerror', (e) => errors.push(e.message))

      await page.goto(`${baseUrl}/dev/ebook-lab`, { waitUntil: 'networkidle' })
      await page.setInputFiles('#ebook-lab-file-input', files)
      await page.waitForFunction(
        (ids) => ids.every((id) => document.querySelector(`[data-page-id="${id}"]`)),
        pageIds,
        { timeout: 60000 },
      )

      await page.evaluate((m) => {
        const root = document.documentElement
        const apply = () => {
          if (root.classList.contains('dark') !== (m === 'dark')) root.classList.toggle('dark', m === 'dark')
          if (root.dataset.theme !== m) root.dataset.theme = m
        }
        new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['class', 'data-theme'] })
        apply()
      }, mode)

      // Force layout of all pages under content-visibility: auto & wait for webfonts
      await page.evaluate(async () => {
        await document.fonts.ready
        for (const pg of document.querySelectorAll('[data-page-id]')) {
          pg.scrollIntoView({ behavior: 'instant', block: 'start' })
        }
        scrollTo(0, 0)
      })
      await page.waitForTimeout(300)

      // Quick D1 single-layer EN -> VI switch verification once per target (1440-light)
      if (width === widths[widths.length - 1] && mode === 'light' && fs.existsSync(viPath)) {
        const beforeEn = await page.evaluate(() => document.querySelectorAll('[data-book] [lang="en"]').length)
        const viBtn = page.locator('button', { hasText: /^VI$/i })
        if ((await viBtn.count()) > 0) {
          await viBtn.first().click()
          await page.waitForTimeout(150)
          const afterVi = await page.evaluate(() => ({
            en: document.querySelectorAll('[data-book] [lang="en"]').length,
            vi: document.querySelectorAll('[data-book] [lang="vi"]').length,
          }))
          const enBtn = page.locator('button', { hasText: /^EN$/i })
          await enBtn.first().click()
          await page.waitForTimeout(150)
          langSwitchOk = beforeEn > 0 && afterVi.vi > 0 && afterVi.en === 0
          if (!langSwitchOk) {
            errors.push(`D1 lang switch failed: beforeEn=${beforeEn}, afterVi=${JSON.stringify(afterVi)}`)
          }
        }
      }

      // Run 8px grid audit scoped strictly to [data-page-id]
      const raw = await page.evaluate(grid.collectGridReport)
      const gridRes = grid.classifyGrid(raw)
      const pageBoxes = await page.evaluate(() =>
        [...document.querySelectorAll('[data-page-id]')].map((e) => {
          const r = e.getBoundingClientRect()
          return { id: e.dataset.pageId, x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }
        }),
      )
      const locate = (b) => {
        if (!b) return 'shell'
        const cx = b.x + b.w / 2
        const cy = b.y + b.h / 2
        return pageBoxes.find((p) => cx >= p.x && cx <= p.x + p.w && cy >= p.y && cy <= p.y + p.h)?.id ?? 'shell'
      }
      const scopedAll = [...gridRes.failures, ...gridRes.warnings].filter((e) => locate(e.box) !== 'shell')
      const counts = Object.fromEntries(KINDS.map((k) => [k, scopedAll.filter((e) => e.kind === k).length]))
      const gridDetails = scopedAll
        .filter((e) => e.kind !== 'B-ext')
        .slice(0, 20)
        .map((e) => `${locate(e.box)}: ${grid.describeGrid(e)}`)

      // Run Layer 3 probe: theme paper lum, scroll frames, >=44px hit targets, WCAG AA contrast, document overflow
      const probe = await page.evaluate(async () => {
        const inPage = (el) => el.closest('[data-page-id]')?.dataset.pageId ?? null
        const colorCanvas = new OffscreenCanvas(1, 1)
        const colorCtx = colorCanvas.getContext('2d', { willReadFrequently: true })
        const parseColor = (css) => {
          if (!css || css === 'transparent') return { r: 0, g: 0, b: 0, a: 0 }
          colorCtx.clearRect(0, 0, 1, 1)
          colorCtx.fillStyle = 'rgba(0, 0, 0, 0)'
          colorCtx.fillStyle = css
          colorCtx.fillRect(0, 0, 1, 1)
          const d = colorCtx.getImageData(0, 0, 1, 1).data
          return { r: d[0], g: d[1], b: d[2], a: d[3] / 255 }
        }
        const compositeOver = (fg, bg) => {
          const a = fg.a + bg.a * (1 - fg.a)
          if (a <= 0) return { r: 0, g: 0, b: 0, a: 0 }
          return {
            r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
            g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
            b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
            a,
          }
        }
        const lin = (c) => {
          const s = c / 255
          return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
        }
        const lum = ({ r, g, b }) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
        const ratio = (a, b) => {
          const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
          return (x + 0.05) / (y + 0.05)
        }
        const dark = document.documentElement.classList.contains('dark')
        const paper = [...document.querySelectorAll('[data-page-id]')].map((pg) => {
          const rawBg = getComputedStyle(pg.querySelector('[data-object]') ?? pg).backgroundColor
          const rgba = parseColor(rawBg)
          return { id: pg.dataset.pageId, raw: rawBg, lum: lum(rgba) }
        })

        const frames = [...document.querySelectorAll('[data-page-id] *')]
          .filter((e) => ['auto', 'scroll'].includes(getComputedStyle(e).overflowX))
          .map((e) => {
            const fails = []
            if (e.scrollHeight > e.clientHeight + 2) fails.push(`clipped height ${e.clientHeight}<${e.scrollHeight}`)
            return { pid: inPage(e), fails }
          })

        const targets = []
        for (const b of document.querySelectorAll('[data-page-id] button, [data-page-id] [role=button]')) {
          const pid = inPage(b)
          if (!pid) continue
          const cs = getComputedStyle(b)
          if (cs.visibility === 'hidden' || cs.display === 'none' || b.closest('.sr-only,[aria-hidden=true]')) continue
          const r = b.getBoundingClientRect()
          if (!r.width || !r.height) continue
          const fails = []
          if (r.height < 43.5) fails.push(`height ${r.height.toFixed(1)}`)
          if (r.width < 43.5 && r.width < 121) fails.push(`width ${r.width.toFixed(1)}`)
          if (fails.length) {
            const label = (b.getAttribute('aria-label') ?? b.textContent ?? '').trim().slice(0, 30)
            targets.push({ pid, label, fails })
          }
        }

        const textEls = []
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          if (!n.textContent.trim()) continue
          const el = n.parentElement
          if (!el || !inPage(el) || el.closest('svg,.sr-only,[aria-hidden=true]')) continue
          const cs = getComputedStyle(el)
          if (cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) continue
          textEls.push(el)
        }
        const contrast = []
        for (const el of new Set(textEls)) {
          const cs = getComputedStyle(el)
          const fgParsed = parseColor(cs.color)
          if (fgParsed.a <= 0) continue
          const size = parseFloat(cs.fontSize)
          const bold = Number(cs.fontWeight) >= 700
          const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5
          const layers = []
          let baseBg = null
          let hasDecorativeSvgBg = false
          const er = el.getBoundingClientRect()
          for (let a = el; a; a = a.parentElement) {
            for (const sib of a.children) {
              if (sib.contains(el)) continue
              if (sib.tagName.toLowerCase() === 'svg' && getComputedStyle(sib).position === 'absolute' && sib.getAttribute('aria-hidden') === 'true') {
                const sr = sib.getBoundingClientRect()
                if (sr.left <= er.left + 2 && sr.right >= er.right - 2 && sr.top <= er.top + 2 && sr.bottom >= er.bottom - 2) {
                  hasDecorativeSvgBg = true
                }
              }
            }
            const c = parseColor(getComputedStyle(a).backgroundColor)
            if (c.a >= 0.99) {
              baseBg = c
              break
            } else if (c.a > 0) {
              layers.push(c)
            }
          }
          if (hasDecorativeSvgBg) continue
          if (!baseBg) baseBg = dark ? { r: 15, g: 15, b: 18, a: 1 } : { r: 255, g: 255, b: 255, a: 1 }
          let effectiveBg = baseBg
          for (let i = layers.length - 1; i >= 0; i--) effectiveBg = compositeOver(layers[i], effectiveBg)
          const effectiveFg = fgParsed.a < 0.99 ? compositeOver(fgParsed, effectiveBg) : fgParsed
          const val = ratio(effectiveFg, effectiveBg)
          if (val < need - 0.005) {
            contrast.push({
              pid: inPage(el),
              label: el.textContent.trim().slice(0, 28),
              fg: `rgb(${Math.round(effectiveFg.r)},${Math.round(effectiveFg.g)},${Math.round(effectiveFg.b)})`,
              bg: `rgb(${Math.round(effectiveBg.r)},${Math.round(effectiveBg.g)},${Math.round(effectiveBg.b)})`,
              val: Number(val.toFixed(2)),
              need,
            })
          }
        }

        return {
          dark,
          paper,
          frames: frames.filter((f) => f.fails.length > 0),
          targets,
          contrast,
          scrollWidth: document.documentElement.scrollWidth,
        }
      })

      const themeFails = []
      if (probe.dark !== (mode === 'dark')) themeFails.push(`html.dark=${probe.dark}`)
      for (const p of probe.paper) {
        if ((mode === 'dark') !== p.lum < 0.25) themeFails.push(`paper ${p.id} ${p.raw} (lum=${p.lum.toFixed(3)}) in ${mode}`)
      }
      papers[width] ??= {}
      papers[width][mode] = probe.paper[0]?.raw

      const fails = [
        ...errors.map((e) => `js: ${e}`),
        ...KINDS.filter((k) => k !== 'B-ext' && counts[k] > 0).map((k) => `grid ${k}=${counts[k]}`),
        ...probe.frames.flatMap((f) => f.fails.map((x) => `frame ${f.pid}: ${x}`)),
        ...probe.targets.flatMap((t) => t.fails.map((x) => `target ${t.pid} "${t.label}": ${x}`)),
        ...probe.contrast.map((c) => `contrast ${c.pid} "${c.label}" ${c.val}<${c.need} (${c.fg} on ${c.bg})`),
        ...themeFails.map((f) => `theme: ${f}`),
        ...(probe.scrollWidth > width ? [`overflow scrollWidth=${probe.scrollWidth}>${width}`] : []),
      ]
      totalFails += fails.length
      results.push({ width, mode, counts, fails, gridDetails, docScrollWidth: probe.scrollWidth })

      console.log(
        `[${tag}] grid ${KINDS.map((k) => `${k}=${counts[k]}`).join(' ')} | contrast=${probe.contrast.length} | targets=${probe.targets.length} | overflow=${probe.scrollWidth}/${width} | fails=${fails.length}`,
      )
      for (const f of fails.slice(0, 12)) console.log(`  x ${f}`)
      for (const d of gridDetails.slice(0, 10)) console.log(`    grid: ${d}`)

      // Capture clean page screenshots in Light mode for side-by-side compare, plus representative Dark & VI shots
      if (shots && mode === 'light') {
        await page.evaluate(() => {
          for (const el of document.querySelectorAll('body *')) {
            if (!el.closest('[data-page-id]') && ['sticky', 'fixed'].includes(getComputedStyle(el).position)) {
              el.style.visibility = 'hidden'
            }
          }
          for (const pg of document.querySelectorAll('[data-page-id]')) {
            pg.style.contentVisibility = 'visible'
          }
        })
        const shotsDir = path.join(targetOut, `app-${width}`)
        fs.mkdirSync(shotsDir, { recursive: true })
        const manifest = []
        for (const p of doc.pages) {
          const pageNum = parsePageNumber(p.pageLabel)
          const fileName = `p${String(pageNum ?? p.pageOrder).padStart(3, '0')}-${p.pageId}.png`
          const loc = page.locator(`[data-page-id="${p.pageId}"]`)
          await loc.scrollIntoViewIfNeeded()
          await loc.screenshot({ path: path.join(shotsDir, fileName) })
          manifest.push({ id: p.pageId, label: p.pageLabel, pageNum, file: fileName })
        }
        fs.writeFileSync(path.join(shotsDir, 'pages.json'), JSON.stringify(manifest, null, 2))

        // At 1440px Light, also capture 1 representative page per pageKind in VI mode
        if (width === 1440 && compareRoot && fs.existsSync(viPath)) {
          const extraDir = path.join(compareRoot, book.workDir, 'extra')
          fs.mkdirSync(extraDir, { recursive: true })
          const viBtn = page.locator('button', { hasText: /^VI$/i })
          if ((await viBtn.count()) > 0) {
            await viBtn.first().click()
            await page.waitForTimeout(200)
            const seenKinds = new Set()
            for (const p of doc.pages) {
              if (seenKinds.has(p.pageKind)) continue
              seenKinds.add(p.pageKind)
              const pageNum = parsePageNumber(p.pageLabel)
              const loc = page.locator(`[data-page-id="${p.pageId}"]`)
              await loc.scrollIntoViewIfNeeded()
              await loc.screenshot({ path: path.join(extraDir, `p${String(pageNum ?? p.pageOrder).padStart(3, '0')}-vi.png`) })
            }
            const enBtn = page.locator('button', { hasText: /^EN$/i })
            if ((await enBtn.count()) > 0) await enBtn.first().click()
          }
        }
      } else if (shots && mode === 'dark' && width === 1440 && compareRoot) {
        const extraDir = path.join(compareRoot, book.workDir, 'extra')
        fs.mkdirSync(extraDir, { recursive: true })
        await page.evaluate(() => {
          for (const el of document.querySelectorAll('body *')) {
            if (!el.closest('[data-page-id]') && ['sticky', 'fixed'].includes(getComputedStyle(el).position)) {
              el.style.visibility = 'hidden'
            }
          }
          for (const pg of document.querySelectorAll('[data-page-id]')) {
            pg.style.contentVisibility = 'visible'
          }
        })
        const seenKinds = new Set()
        for (const p of doc.pages) {
          if (seenKinds.has(p.pageKind)) continue
          seenKinds.add(p.pageKind)
          const pageNum = parsePageNumber(p.pageLabel)
          const loc = page.locator(`[data-page-id="${p.pageId}"]`)
          await loc.scrollIntoViewIfNeeded()
          await loc.screenshot({ path: path.join(extraDir, `p${String(pageNum ?? p.pageOrder).padStart(3, '0')}-dark.png`) })
        }
      }

      await page.close()
    }
  }

  for (const [w, pair] of Object.entries(papers)) {
    if (pair.light && pair.dark && pair.light === pair.dark) {
      totalFails++
      console.log(`  x [${book.workDir}] ${w}: light and dark papers identical (${pair.light})`)
    }
  }

  fs.writeFileSync(
    path.join(targetOut, 'audit-summary.json'),
    JSON.stringify({ book: book.workDir, unit, langSwitchOk, totalFails, results }, null, 2),
  )

  // Compose side-by-side compare PNGs: compare/<workDir>/pNNN-<width>.png
  if (shots && compareRoot) {
    const compareDir = path.join(compareRoot, book.workDir)
    assertOutsideRepo(compareDir, 'compare dir')
    for (const width of widths) {
      execFileSync(
        'python',
        [
          path.join(HERE, 'compose-compare-lab.py'),
          '--book',
          String(book.number),
          '--pages-dir',
          path.join(targetOut, `app-${width}`),
          '--out-dir',
          compareDir,
          '--width-tag',
          String(width),
        ],
        { stdio: 'inherit', env: { ...process.env, EBOOK_WORKSPACE: WORKSPACE } },
      )
    }
  }

  return { book: book.workDir, unit, langSwitchOk, totalFails, results }
}

runMain(async () => {
  const args = parseArgs(process.argv.slice(2), {
    known: ['targets', 'book', 'unit', 'base-url', 'out', 'compare-root', 'widths', 'modes', 'shots'],
  })
  const targets = resolveTargets(args)
  const baseUrl = String(args['base-url'] ?? 'http://127.0.0.1:4179').replace(/\/$/, '')
  const widths = String(args.widths ?? '360,1440').split(',').map(Number)
  const modes = String(args.modes ?? 'light,dark').split(',').map((m) => m.trim())
  const shots = args.shots !== 'no'
  const outRoot = path.resolve(args.out ?? path.join(WORKSPACE, '..', '_lab-audit'))
  assertOutsideRepo(outRoot, 'audit-lab --out')
  const compareRoot = args['compare-root'] ? path.resolve(args['compare-root']) : null
  if (compareRoot) assertOutsideRepo(compareRoot, 'audit-lab --compare-root')

  const grid = await import(pathToFileURL(path.join(REPO, 'scripts', 'verify-screen-grid.mjs')))
  const req = createRequire(path.join(REPO, 'apps', 'web', 'package.json'))
  const browser = await req('@playwright/test').chromium.launch()

  const t0 = Date.now()
  try {
    const outcomes = await Promise.all(
      targets.map((t) =>
        auditOneTarget(browser, grid, {
          ...t,
          baseUrl,
          widths,
          modes,
          shots,
          outRoot,
          compareRoot,
        }),
      ),
    )
    const totalFails = outcomes.reduce((acc, o) => acc + o.totalFails, 0)
    const elapsed = ((Date.now() - t0) / 1000).toFixed(1)
    console.log(`\n=== audit-lab done in ${elapsed}s | totalFails=${totalFails} ===`)
    for (const o of outcomes) {
      console.log(`  ${o.book}/${o.unit}: fails=${o.totalFails}, langSwitchOk=${o.langSwitchOk}`)
    }
    process.exit(totalFails === 0 ? 0 : 1)
  } finally {
    await browser.close().catch(() => {})
  }
})
