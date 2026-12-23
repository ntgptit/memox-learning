// audit-lab.mjs — Offline 4-layer ebook kit auditor & side-by-side capture runner via /dev/ebook-lab (NO DB writes).
// Usage:
//   EBOOK_WORKSPACE=<dir> node tools/ebook-pipeline/audit-lab.mjs
//     --targets 1:unit-21,2:unit-10,3:unit-02
//     --base-url http://127.0.0.1:4179
//     --out <dir-outside-repo>
//     [--compare-root <dir-outside-repo>]
//     [--art-root <dir-outside-repo>]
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

const ART_EXT_RE = /\.(?:webp|png|jpe?g|avif)$/i

function collectArtFiles(artRoot, workDir, unit) {
  if (!artRoot) return []
  const finalDir = path.join(artRoot, workDir, unit, 'final')
  if (!fs.existsSync(finalDir)) return []
  return fs
    .readdirSync(finalDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && ART_EXT_RE.test(entry.name))
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((entry) => path.join(finalDir, entry.name))
}

async function auditOneTarget(browser, grid, { book, unit, baseUrl, widths, modes, langs, shots, outRoot, compareRoot, artRoot }) {
  const unitDir = path.join(WORKSPACE, book.workDir, unit)
  const docPath = path.join(unitDir, `${unit}.document.json`)
  const enPath = path.join(unitDir, `${unit}.en.translations.json`)
  const viPath = path.join(unitDir, `${unit}.vi.translations.json`)
  const manifestPath = path.join(WORKSPACE, book.workDir, 'art', `${unit}-manifest.yaml`)
  const artFiles = collectArtFiles(artRoot, book.workDir, unit)
  const files = [...[docPath, enPath, viPath, manifestPath].filter((f) => fs.existsSync(f)), ...artFiles]
  if (!fs.existsSync(docPath)) throw new Error(`Missing document JSON: ${docPath}`)

  const doc = JSON.parse(fs.readFileSync(docPath, 'utf8').replace(/^\uFEFF/, ''))
  const pageIds = doc.pages.map((p) => p.pageId)
  const targetOut = path.join(outRoot, book.workDir, unit)
  fs.mkdirSync(targetOut, { recursive: true })

  const results = []
  const papers = {}
  let totalFails = 0
  let langSwitchOk = false
  let fontScaleRatio = null
  const a1Checks = []

  for (const width of widths) {
    for (const mode of modes) {
      const page = await browser.newPage({
        viewport: { width, height: 900 },
        deviceScaleFactor: 1,
        reducedMotion: 'reduce',
        colorScheme: mode,
        hasTouch: width < 640,
      })
      const pageErrors = []
      page.on('pageerror', (e) => pageErrors.push(e.message))

      await page.goto(`${baseUrl}/dev/ebook-lab`, { waitUntil: 'networkidle' })
      await page.waitForFunction(() => !document.getElementById('launch'), null, { timeout: 30000 })
      await page.setInputFiles('#ebook-lab-file-input', files)
      await page.waitForFunction(
        (ids) =>
          ids.every((id) => document.querySelector(`[data-page-id="${id}"]`)) &&
          document.querySelectorAll('[data-page-pending]').length === 0,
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

      // Force layout of all pages under content-visibility: auto & wait for webfonts + real images
      await page.evaluate(async () => {
        await document.fonts.ready
        for (const pg of document.querySelectorAll('[data-page-id]')) {
          pg.scrollIntoView({ behavior: 'instant', block: 'start' })
        }
        await Promise.all(
          [...document.querySelectorAll('[data-page-id] img')].map((img) =>
            img.complete ? img.decode().catch(() => {}) : new Promise((r) => { img.onload = r; img.onerror = r }),
          ),
        )
        scrollTo(0, 0)
      })
      await page.waitForTimeout(250)

      // Once per target (1440-light): check D1 EN->VI switch + --eb-font-scale: 1.3 responsiveness (US-8 / UO-54)
      if (width === widths[widths.length - 1] && mode === 'light') {
        if (fs.existsSync(viPath)) {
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
            langSwitchOk = beforeEn > 0 && afterVi.vi > 0
            if (!langSwitchOk) {
              pageErrors.push(`D1 lang switch failed: beforeEn=${beforeEn}, afterVi=${JSON.stringify(afterVi)}`)
            }
          }
        }
        // Check --eb-font-scale: 1.3 scales >= 90% of text elements
        fontScaleRatio = await page.evaluate(() => {
          const root = document.querySelector('[data-ebook-root]') ?? document.documentElement
          const els = [...document.querySelectorAll('[data-page-id] p, [data-page-id] li, [data-page-id] td, [data-page-id] th, [data-page-id] h1, [data-page-id] h2, [data-page-id] h3')]
            .filter((el) => {
              const cs = getComputedStyle(el)
              const r = el.getBoundingClientRect()
              return cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 && el.textContent.trim().length > 0
            })
          const before = els.map((el) => parseFloat(getComputedStyle(el).fontSize))
          root.style.setProperty('--eb-font-scale', '1.3')
          const after = els.map((el) => parseFloat(getComputedStyle(el).fontSize))
          root.style.removeProperty('--eb-font-scale')
          let scaled = 0
          for (let i = 0; i < before.length; i++) {
            if (before[i] > 0 && after[i] / before[i] >= 1.15) scaled++
          }
          return { scaled, total: before.length, pct: before.length ? Number(((scaled / before.length) * 100).toFixed(1)) : 100 }
        })
        await page.waitForTimeout(220)
        if (fontScaleRatio.total > 0 && fontScaleRatio.pct < 90) {
          pageErrors.push(`font-scale 1.3 only scaled ${fontScaleRatio.scaled}/${fontScaleRatio.total} (${fontScaleRatio.pct}%)`)
        }
      }

      for (const lang of langs) {
        const langBtn = page.locator('button', { hasText: new RegExp(`^${lang}$`, 'i') })
        if ((await langBtn.count()) > 0) {
          await langBtn.first().click()
          await page.waitForTimeout(150)
        }

        const tag = `${book.workDir}/${unit} ${width}-${mode}-${lang}`
        const errors = [...pageErrors]
        pageErrors.length = 0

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

        // Run Layer 3 + UI-4 + UI-5 geometric probe
        const probe = await page.evaluate(
          async ({ vw, workDir }) => {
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
                if (e.classList.contains('eb-cue-table-scroll') && (e.getAttribute('role') !== 'region' || e.getAttribute('tabindex') !== '0')) {
                  fails.push('scroll table missing role=region or tabindex=0')
                }
                return { pid: inPage(e), fails }
              })

            // UI-4, UI-5 & UI-6 geometry checks
            const ui4Fails = []
            const ui5Metrics = { B1: [], B2: [], B5: [], B7: [], B9: [], D2: [], D3: [], D4: [], A1_ref: [], A2_passage: [], A3_nl: [], A4_scroll: [], A5_img: [] }

            // 1. Full-bleed lesson bands at 1440px (UO-5 / US-6)
            if (vw >= 1024) {
              for (const band of document.querySelectorAll('[data-page-id] [data-kgiu-lesson-band]')) {
                const pg = band.closest('[data-object]') ?? band.closest('[data-page-id]')
                if (!pg) continue
                const br = band.getBoundingClientRect()
                const pr = pg.getBoundingClientRect()
                if (Math.abs(br.left - pr.left) > 3 || Math.abs(br.right - pr.right) > 3) {
                  ui4Fails.push(`band ${inPage(band)}: gap L=${(br.left - pr.left).toFixed(1)} R=${(pr.right - br.right).toFixed(1)}`)
                }
              }
            }

            // UI-5 B1: Exercise frame flush to page bottom (when last content block) and top (when first content block)
            for (const sheet of document.querySelectorAll('[data-page-id] [data-object]')) {
              const pid = inPage(sheet)
              const sr = sheet.getBoundingClientRect()
              const exFrames = [...sheet.querySelectorAll('.kgiu-frame-exercise, .kgiu-beg-exercise-wrap, .kgiu-int-exercise-wrap')]
                .filter((el) => !el.parentElement?.closest('.kgiu-beg-exercise-wrap, .kgiu-int-exercise-wrap'))
              if (exFrames.length === 0) continue
              const firstEx = exFrames[0]
              const lastEx = exFrames[exFrames.length - 1]
              // Check if firstEx is the first block on the page (no visible block before it inside content wrapper)
              const blocksInPage = [...sheet.querySelectorAll('[data-block]')]
              const firstBlock = blocksInPage[0]
              const lastBlock = blocksInPage[blocksInPage.length - 1]
              if (firstBlock && firstEx.contains(firstBlock)) {
                const topGap = firstEx.getBoundingClientRect().top - sr.top
                ui5Metrics.B1.push({ pid, edge: 'top', gap: Number(topGap.toFixed(1)) })
                if (topGap > 2) {
                  ui4Fails.push(`B1 ${pid}: top gap ${topGap.toFixed(1)}px > 2px`)
                }
              }
              if (lastBlock && lastEx.contains(lastBlock)) {
                const bottomGap = sr.bottom - lastEx.getBoundingClientRect().bottom
                ui5Metrics.B1.push({ pid, edge: 'bottom', gap: Number(bottomGap.toFixed(1)) })
                if (bottomGap > 2) {
                  ui4Fails.push(`B1 ${pid}: bottom gap ${bottomGap.toFixed(1)}px > 2px`)
                }
              }
            }

            // UI-5 B2: Tip badge must not intersect first vocab entry (0px overlap)
            for (const tip of document.querySelectorAll('[data-page-id] [data-kgiu-tip-bubble]')) {
              const pid = inPage(tip)
              const badge = tip.querySelector('h4, .kgiu-tip-badge')
              const entry = tip.querySelector('.kgiu-tip-entry')
              if (!badge || !entry) continue
              const br = badge.getBoundingClientRect()
              const er = entry.getBoundingClientRect()
              const overlapX = Math.max(0, Math.min(br.right, er.right) - Math.max(br.left, er.left))
              const overlapY = Math.max(0, Math.min(br.bottom, er.bottom) - Math.max(br.top, er.top))
              ui5Metrics.B2.push({ pid, overlapX: Number(overlapX.toFixed(1)), overlapY: Number(overlapY.toFixed(1)) })
              if (overlapX > 0.5 && overlapY > 0.5) {
                ui4Fails.push(`B2 ${pid}: Tip badge overlaps entry (${overlapX.toFixed(1)}x${overlapY.toFixed(1)}px)`)
              }
            }

            // UI-5 B5: Exercise prompts within a chapter share one consistent style (fontSize, fontWeight, color)
            if (vw >= 1024) {
              const promptStyles = new Map()
              const promptEls = [
                ...document.querySelectorAll('[data-page-id] .kgiu-ex-prompt'),
                ...document.querySelectorAll('[data-page-id] [data-frame-kind="exercise"] [data-block-kind="page-note"] p:not([lang="en"]):not([lang="vi"])'),
              ].filter((el) => !el.closest('.sr-only') && el.getBoundingClientRect().height > 0 && el.textContent.trim().length > 0)
              for (const el of promptEls) {
                const cs = getComputedStyle(el)
                const sig = `${Math.round(parseFloat(cs.fontSize))}px/${cs.fontWeight}/${cs.color}`
                const list = promptStyles.get(sig) ?? []
                list.push(`${inPage(el)}:${el.textContent.trim().slice(0, 18)}`)
                promptStyles.set(sig, list)
              }
              ui5Metrics.B5 = [...promptStyles.entries()].map(([sig, items]) => ({ sig, count: items.length, sample: items[0] }))
              if (promptStyles.size > 1) {
                ui4Fails.push(`B5 ${workDir}: ${promptStyles.size} distinct prompt styles (${[...promptStyles.keys()].join(' vs ')})`)
              }
            }

            // UI-5 B7: Compare frame columns equal width and (n) markers aligned <= 1.5px at 1440px
            if (vw >= 1024) {
              for (const cmp of document.querySelectorAll('[data-page-id] [data-frame-kind="compare"]')) {
                const pid = inPage(cmp)
                const alignedCells1 = [...cmp.querySelectorAll('.kgiu-compare-body-cell[data-cmp-col="1"]')]
                const alignedCells2 = [...cmp.querySelectorAll('.kgiu-compare-body-cell[data-cmp-col="2"]')]
                if (alignedCells1.length > 0 && alignedCells1.length === alignedCells2.length) {
                  for (let idx = 0; idx < alignedCells1.length; idx++) {
                    const r1 = alignedCells1[idx].getBoundingClientRect()
                    const r2 = alignedCells2[idx].getBoundingClientRect()
                    const topDiff = Math.abs(r1.top - r2.top)
                    const widthDiff = Math.abs(r1.width - r2.width)
                    ui5Metrics.B7.push({ pid, item: idx + 1, topDiff: Number(topDiff.toFixed(1)), widthDiff: Number(widthDiff.toFixed(1)) })
                    if (topDiff > 1.5) ui4Fails.push(`B7 ${pid}: compare (${idx + 1}) top diff ${topDiff.toFixed(1)}px > 1.5px`)
                    if (widthDiff > 4) ui4Fails.push(`B7 ${pid}: compare col width diff ${widthDiff.toFixed(1)}px > 4px`)
                  }
                  continue
                }
                const col1 = cmp.querySelector('[data-frame-column="1"]')
                const col2 = cmp.querySelector('[data-frame-column="2"]')
                if (col1 && col2) {
                  const r1 = col1.getBoundingClientRect()
                  const r2 = col2.getBoundingClientRect()
                  const widthDiff = Math.abs(r1.width - r2.width)
                  const m1 = [...col1.querySelectorAll('[data-block-kind="page-note"]')].filter((n) => /^\(\d+\)/.test(n.textContent.trim()))
                  const m2 = [...col2.querySelectorAll('[data-block-kind="page-note"]')].filter((n) => /^\(\d+\)/.test(n.textContent.trim()))
                  if (m1.length > 0 && m1.length === m2.length) {
                    for (let idx = 0; idx < m1.length; idx++) {
                      const topDiff = Math.abs(m1[idx].getBoundingClientRect().top - m2[idx].getBoundingClientRect().top)
                      ui5Metrics.B7.push({ pid, item: idx + 1, topDiff: Number(topDiff.toFixed(1)), widthDiff: Number(widthDiff.toFixed(1)) })
                      if (topDiff > 1.5) ui4Fails.push(`B7 ${pid}: compare (${idx + 1}) top diff ${topDiff.toFixed(1)}px > 1.5px`)
                    }
                    if (widthDiff > 4) ui4Fails.push(`B7 ${pid}: compare col width diff ${widthDiff.toFixed(1)}px > 4px`)
                  }
                }
              }
            }

            // UI-5 B9: SpeakingDrill left-column % within <= 4pp of print targets (TC 174: 50, TC 178: 44, CC 32: 45)
            if (vw >= 1024) {
              const B9_TARGETS = {
                'ki-p174': 50,
                'ki-p178': 44,
                'ka-p032': 45,
              }
              for (const drill of document.querySelectorAll('[data-page-id] [data-kgiu-speaking-drill]')) {
                const pid = inPage(drill)
                const row = drill.querySelector('.kgiu-drill-row')
                if (!row) continue
                const cells = row.querySelectorAll('.kgiu-drill-cell-a, .kgiu-drill-cell-b')
                if (cells.length < 2) continue
                const rr = row.getBoundingClientRect()
                const c0 = cells[0].getBoundingClientRect()
                const leftPct = rr.width > 0 ? Number(((c0.width / rr.width) * 100).toFixed(1)) : 0
                const target = B9_TARGETS[pid]
                ui5Metrics.B9.push({ pid, leftPct, target: target ?? null })
                if (target !== undefined && Math.abs(leftPct - target) > 4) {
                  ui4Fails.push(`B9 ${pid}: drill left col ${leftPct}% vs print ${target}% (diff ${Math.abs(leftPct - target).toFixed(1)}pp > 4pp)`)
                }
              }
            }

            // UI-5 D2: 360px blank underline vertical offset vs adjacent text baseline <= 6px
            if (vw < 640) {
              for (const inp of document.querySelectorAll('[data-page-id] .eb-f-slot input[data-ebook-blank]')) {
                const pid = inPage(inp)
                const ir = inp.getBoundingClientRect()
                if (ir.width === 0 || ir.height === 0) continue
                const pEl = inp.closest('.eb-f-text')
                if (!pEl) continue
                // Find a text node in the same paragraph to measure actual text line bottom
                const range = document.createRange()
                const walker = document.createTreeWalker(pEl, NodeFilter.SHOW_TEXT)
                let textBottom = null
                for (let tn = walker.nextNode(); tn; tn = walker.nextNode()) {
                  if (!tn.textContent.trim() || tn.parentElement?.closest('.eb-f-slot')) continue
                  range.selectNodeContents(tn)
                  const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0)
                  const sameLine = rects.find((r) => r.top >= ir.top - 12 && r.bottom <= ir.bottom + 12)
                  if (sameLine) {
                    textBottom = sameLine.bottom
                    break
                  }
                }
                if (textBottom !== null) {
                  // Effective underline Y: border-bottom sits at ir.bottom unless custom baseline-line is drawn via background
                  const cs = getComputedStyle(inp)
                  const hasBorderBottom = parseFloat(cs.borderBottomWidth) > 0 && cs.borderBottomColor !== 'rgba(0, 0, 0, 0)'
                  const underlineY = hasBorderBottom ? ir.bottom : ir.top + ir.height * 0.5 + parseFloat(cs.fontSize) * 0.65
                  const diff = Math.abs(underlineY - textBottom)
                  ui5Metrics.D2.push({ pid, diff: Number(diff.toFixed(1)) })
                  if (diff > 6) {
                    ui4Fails.push(`D2 ${pid}: blank underline offset ${diff.toFixed(1)}px > 6px`)
                  }
                }
              }
            }

            // UI-5 D3: 360px Hiện bản dịch button must be on separate row from prompt
            if (vw < 640) {
              for (const toggle of document.querySelectorAll('[data-page-id] [data-kgiu-tr-toggle]')) {
                const pid = inPage(toggle)
                const tr = toggle.getBoundingClientRect()
                if (tr.width === 0 || tr.height === 0) continue
                const prompt = toggle.parentElement?.querySelector('.kgiu-ex-prompt')
                if (!prompt || prompt.closest('.sr-only')) continue
                const pr = prompt.getBoundingClientRect()
                if (pr.width === 0 || pr.height === 0) continue
                const sameRow = !(tr.top >= pr.bottom - 2 || pr.top >= tr.bottom - 2)
                ui5Metrics.D3.push({ pid, promptW: Number(pr.width.toFixed(1)), sameRow })
                if (sameRow) {
                  ui4Fails.push(`D3 ${pid}: toggle on same row as prompt (promptW=${pr.width.toFixed(1)}px)`)
                }
              }
            }

            // UI-5 D4: 360px tables SC 290, SC 293, TC 170 must fit without horizontal clipping
            if (vw < 640) {
              const mustFitPages = new Set(['kb-p290', 'kb-p293', 'ki-p170'])
              for (const wrap of document.querySelectorAll('[data-page-id] .eb-cue-table-scroll')) {
                const pid = inPage(wrap)
                const overflowPx = wrap.scrollWidth - wrap.clientWidth
                if (mustFitPages.has(pid)) {
                  ui5Metrics.D4.push({ pid, scrollW: wrap.scrollWidth, clientW: wrap.clientWidth, overflowPx })
                  if (overflowPx > 1) {
                    ui4Fails.push(`D4 ${pid}: table clipped ${wrap.scrollWidth}>${wrap.clientWidth} (+${overflowPx}px)`)
                  }
                } else if (overflowPx > 2) {
                  // UI-6 A4: Scrollable table MUST have a visible non-occluded scroll cue above the table (not hidden under opaque table background)
                  const hostWrap = wrap.closest('.eb-cue-table-scroll-wrap')
                  const hasOverlayCue =
                    hostWrap !== null &&
                    hostWrap.dataset.scrollRight === 'true' &&
                    getComputedStyle(hostWrap, '::after').backgroundImage !== 'none' &&
                    parseFloat(getComputedStyle(hostWrap, '::after').width) >= 12
                  const tbl = wrap.querySelector('table')
                  const tblBg = tbl ? parseColor(getComputedStyle(tbl).backgroundColor) : { a: 0 }
                  const bgImg = getComputedStyle(wrap).backgroundImage
                  const visibleBgCue = bgImg !== 'none' && tblBg.a < 0.05
                  const hasVisibleCue = hasOverlayCue || visibleBgCue
                  ui5Metrics.D4.push({ pid, scrollW: wrap.scrollWidth, clientW: wrap.clientWidth, hasCue: hasVisibleCue })
                  ui5Metrics.A4_scroll.push({ pid, scrollW: wrap.scrollWidth, clientW: wrap.clientWidth, hasVisibleCue })
                  if (!hasVisibleCue) {
                    ui4Fails.push(`UI6-A4 ${pid}: scrollable table (${wrap.scrollWidth}>${wrap.clientWidth}) has no visible unoccluded scroll cue`)
                  }
                }
              }
            }

            // UI-6 A1: .kgiu-note-reference text element (<p>) must actually be blue (not dark ink)
            for (const refNote of document.querySelectorAll('[data-page-id] .kgiu-note-reference')) {
              const pid = inPage(refNote)
              const textEl = refNote.querySelector('p') ?? refNote
              const col = parseColor(getComputedStyle(textEl).color)
              const blueDelta = Math.round(col.b - col.r)
              const isBlue = blueDelta >= 20
              ui5Metrics.A1_ref.push({ pid, tag: textEl.tagName, color: getComputedStyle(textEl).color, blueDelta, isBlue })
              if (!isBlue) {
                ui4Fails.push(`UI6-A1 ${pid}: reference note <${textEl.tagName}> color ${getComputedStyle(textEl).color} not blue`)
              }
            }

            // UI-6 A2: passage-box / multi-blank paragraphs must stay inline flow (never display:flex)
            for (const pEl of document.querySelectorAll('[data-page-id] .kgiu-passage-box .eb-f-text, [data-page-id] .eb-f-text')) {
              const pid = inPage(pEl)
              const inPassage = Boolean(pEl.closest('.kgiu-passage-box'))
              const blankCount = pEl.querySelectorAll('[data-ebook-blank], .eb-f-given').length
              if (!inPassage && blankCount < 2) continue
              const disp = getComputedStyle(pEl).display
              ui5Metrics.A2_passage.push({ pid, inPassage, blankCount, disp })
              if (disp.includes('flex')) {
                ui4Fails.push(`UI6-A2 ${pid}: multi-blank/passage paragraph uses display:${disp} (breaks inline flow)`)
              }
            }

            // UI-6 A3: newline-separated segments (e.g. ka-p254) must render on separate vertical lines
            for (const itemEl of document.querySelectorAll('[data-page-id="ka-p254"] .eb-f-item')) {
              const pid = inPage(itemEl)
              const lines = [...itemEl.querySelectorAll('.eb-f-text')]
              const subLines = [...itemEl.querySelectorAll('.eb-f-subline')]
              const blanks = [...itemEl.querySelectorAll('input[data-ebook-blank], textarea[data-ebook-blank], .eb-f-given')]
              if (blanks.length >= 2) {
                const r0 = blanks[0].getBoundingClientRect()
                const r1 = blanks[1].getBoundingClientRect()
                const separated = r1.top > r0.top + 14
                ui5Metrics.A3_nl.push({ pid, lineCount: lines.length || subLines.length, dy: Number((r1.top - r0.top).toFixed(1)), separated })
                if (!separated) {
                  ui4Fails.push(`UI6-A3 ${pid}: newline-separated blanks rendered on same line (dy=${(r1.top - r0.top).toFixed(1)}px)`)
                }
              }
            }

            // UI-6 A5: missing-image placeholders must never overflow text or collide with adjacent placeholders
            const placeholderRectsByPage = new Map()
            for (const ph of document.querySelectorAll('[data-page-id] [role="img"][data-media-slot]')) {
              const pid = inPage(ph)
              const r = ph.getBoundingClientRect()
              if (r.width === 0 || r.height === 0) continue
              const overflowY = ph.scrollHeight - ph.clientHeight
              if (overflowY > 3) {
                ui5Metrics.A5_img.push({ pid, slot: ph.dataset.mediaSlot, overflowY })
                ui4Fails.push(`UI6-A5 ${pid}: placeholder ${ph.dataset.mediaSlot} text overflows by ${overflowY}px`)
              }
              const list = placeholderRectsByPage.get(pid) ?? []
              for (const prev of list) {
                const ox = Math.max(0, Math.min(r.right, prev.r.right) - Math.max(r.left, prev.r.left))
                const oy = Math.max(0, Math.min(r.bottom, prev.r.bottom) - Math.max(r.top, prev.r.top))
                if (ox > 4 && oy > 2) {
                  ui5Metrics.A5_img.push({ pid, slot: ph.dataset.mediaSlot, collideWith: prev.slot, oy: Number(oy.toFixed(1)) })
                  ui4Fails.push(`UI6-A5 ${pid}: placeholder ${ph.dataset.mediaSlot} overlaps ${prev.slot} by ${oy.toFixed(1)}px`)
                }
              }
              list.push({ slot: ph.dataset.mediaSlot, r })
              placeholderRectsByPage.set(pid, list)
            }

            // 2. Note translation strictly smaller than Korean explanation (UO-6 / US-7)
            for (const note of document.querySelectorAll('[data-page-id] [data-kgiu-note]')) {
              const koP = note.querySelector('p:not([lang="en"]):not([lang="vi"])')
              const trP = note.querySelector('p[lang="en"], p[lang="vi"]')
              if (koP && trP) {
                const koSize = parseFloat(getComputedStyle(koP).fontSize)
                const trSize = parseFloat(getComputedStyle(trP).fontSize)
                if (trSize >= koSize - 0.5) {
                  ui4Fails.push(`note-size ${inPage(note)}: tr=${trSize.toFixed(1)} >= ko=${koSize.toFixed(1)}`)
                }
              }
            }

            // 3. Given blanks never overflow page bounds (UO-1)
            for (const given of document.querySelectorAll('[data-page-id] [data-given="true"], [data-page-id] .eb-f-given')) {
              const pg = given.closest('[data-page-id]')
              if (!pg) continue
              const gr = given.getBoundingClientRect()
              const pr = pg.getBoundingClientRect()
              if (gr.right > pr.right + 2) {
                ui4Fails.push(`given-overflow ${pg.dataset.pageId}: right ${gr.right.toFixed(1)}>${pr.right.toFixed(1)}`)
              }
            }

            // 4. verb-pairs table fits container at 1440px (UO-4)
            if (vw >= 1024) {
              for (const wrap of document.querySelectorAll('[data-page-id] [data-kgiu-table="verb-pairs"] .eb-cue-table-scroll')) {
                if (wrap.scrollWidth > wrap.clientWidth + 2) {
                  ui4Fails.push(`verb-pairs-overflow ${inPage(wrap)}: ${wrap.scrollWidth}>${wrap.clientWidth}`)
                }
              }
            }

            // 5. Interactive hit targets: buttons + inputs + textareas (UO-39 / US-33 / UO-16 / UO-18)
            const targets = []
            const selector = vw < 640
              ? '[data-page-id] button, [data-page-id] [role=button], [data-page-id] input, [data-page-id] textarea'
              : '[data-page-id] button, [data-page-id] [role=button]'
            for (const b of document.querySelectorAll(selector)) {
              const pid = inPage(b)
              if (!pid) continue
              const cs = getComputedStyle(b)
              if (cs.visibility === 'hidden' || cs.display === 'none' || b.closest('.sr-only,[aria-hidden=true]')) continue
              const r = b.getBoundingClientRect()
              if (!r.width || !r.height) continue
              // On desktop (mouse pointer), compact drill rows, Tip vocab buttons, and inline translation toggles are intentionally <44px (Decisions #7, UO-16, UO-18)
              if (vw >= 640 && (b.classList.contains('kgiu-drill-row') || b.closest('[data-kgiu-tip-bubble]') || b.classList.contains('kgiu-ex-tr-toggle'))) {
                continue
              }
              const fails = []
              if (r.height < 43.5) fails.push(`height ${r.height.toFixed(1)}`)
              if (r.width < 43.5 && r.width < 121) fails.push(`width ${r.width.toFixed(1)}`)
              if (fails.length) {
                const label = (b.getAttribute('aria-label') ?? b.textContent ?? b.tagName).trim().slice(0, 30)
                targets.push({ pid, label, fails })
              }
            }

            // 6. Input/textarea clipping check (US-9 / N-2): visible inputs must have sensible width and not clip empty/short text
            for (const inp of document.querySelectorAll('[data-page-id] input[data-ebook-blank], [data-page-id] textarea[data-ebook-blank]')) {
              const r = inp.getBoundingClientRect()
              if (r.width === 0 || r.height === 0) continue
              if (r.width < 48) {
                ui4Fails.push(`blank-narrow ${inPage(inp)}: width=${r.width.toFixed(1)}`)
              }
              if (inp.tagName === 'INPUT' && inp.scrollWidth > inp.clientWidth + 3) {
                ui4Fails.push(`blank-clip ${inPage(inp)}: scrollWidth=${inp.scrollWidth}>clientWidth=${inp.clientWidth}`)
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
              ui4Fails,
              ui5Metrics,
              targets,
              contrast,
              scrollWidth: document.documentElement.scrollWidth,
            }
          },
          { vw: width, workDir: book.workDir },
        )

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
          ...probe.ui4Fails.map((x) => `ui4: ${x}`),
          ...probe.targets.flatMap((t) => t.fails.map((x) => `target ${t.pid} "${t.label}": ${x}`)),
          ...probe.contrast.map((c) => `contrast ${c.pid} "${c.label}" ${c.val}<${c.need} (${c.fg} on ${c.bg})`),
          ...themeFails.map((f) => `theme: ${f}`),
          ...(probe.scrollWidth > width ? [`overflow scrollWidth=${probe.scrollWidth}>${width}`] : []),
        ]
        totalFails += fails.length
        results.push({ width, mode, lang, counts, fails, ui5Metrics: probe.ui5Metrics, gridDetails, docScrollWidth: probe.scrollWidth })

        console.log(
          `[${tag}] grid ${KINDS.map((k) => `${k}=${counts[k]}`).join(' ')} | ui4=${probe.ui4Fails.length} | contrast=${probe.contrast.length} | targets=${probe.targets.length} | overflow=${probe.scrollWidth}/${width} | fails=${fails.length}`,
        )
        for (const f of fails.slice(0, 12)) console.log(`  x ${f}`)
        for (const d of gridDetails.slice(0, 10)) console.log(`    grid: ${d}`)

        // Capture clean page screenshots in Light EN for side-by-side compare, plus representative Dark & VI shots
        if (shots && mode === 'light' && lang === 'en') {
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
        } else if (shots && mode === 'light' && lang === 'vi' && width === 1440 && compareRoot) {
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
            await loc.screenshot({ path: path.join(extraDir, `p${String(pageNum ?? p.pageOrder).padStart(3, '0')}-vi.png`) })
          }
        } else if (shots && mode === 'dark' && lang === 'en' && width === 1440 && compareRoot) {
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
      }

      // UI-5 A1: interactive check on a given-first / multi-blank exercise block (once per target at 1440-light)
      if (width === widths[widths.length - 1] && mode === 'light') {
        const A1_TARGETS = {
          beginner: { pageId: 'kb-p294', expectedWrong: ['1', '2', '3', '4', '5', '6'], expectedRevealedCount: 6 },
          intermediate: { pageId: 'ki-p180', expectedWrong: ['2', '3', '4', '5'], expectedRevealedCount: 4 },
          advanced: { pageId: 'ka-p040', expectedWrong: ['2', '3', '4', '5'], expectedRevealedCount: 4 },
        }
        const cfg = A1_TARGETS[book.workDir]
        if (cfg) {
          const blk = page.locator(`[data-page-id="${cfg.pageId}"] [data-block-kind="exercise-fill"]`).first()
          if ((await blk.count()) > 0) {
            const blanks = blk.locator('input[data-ebook-blank]:not([disabled]), textarea[data-ebook-blank]:not([disabled])')
            const count = await blanks.count()
            for (let i = 0; i < count; i++) {
              await blanks.nth(i).fill('오답테스트')
            }
            const checkBtn = blk.locator('[data-action="check"] button').first()
            await checkBtn.click()
            await page.waitForTimeout(150)
            const statusAfterCheck = (await blk.locator('[role="status"]').first().textContent())?.trim() ?? ''
            const revealBtn = blk.locator('[data-action="reveal-answers"] button').first()
            let statusAfterReveal = ''
            if ((await revealBtn.count()) > 0) {
              await revealBtn.click()
              await page.waitForTimeout(150)
              statusAfterReveal = (await blk.locator('[role="status"]').first().textContent())?.trim() ?? ''
            }
            const expectedListStr = cfg.expectedWrong.join(', ')
            const hasExpectedWrong = statusAfterCheck.includes(expectedListStr) && !statusAfterCheck.includes(`${expectedListStr},`)
            const hasExpectedReveal = statusAfterReveal.includes(String(cfg.expectedRevealedCount))
            const ok = hasExpectedWrong && hasExpectedReveal
            a1Checks.push({ pageId: cfg.pageId, statusAfterCheck, statusAfterReveal, expectedListStr, expectedRevealedCount: cfg.expectedRevealedCount, ok })
            if (!ok) {
              totalFails++
              console.log(`  x [A1 ${book.workDir}/${cfg.pageId}] check="${statusAfterCheck}" (expected "${expectedListStr}") | reveal="${statusAfterReveal}" (expected ${cfg.expectedRevealedCount})`)
            } else {
              console.log(`  ok [A1 ${book.workDir}/${cfg.pageId}] check="${statusAfterCheck}" | reveal="${statusAfterReveal}"`)
            }
          }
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
    JSON.stringify({ book: book.workDir, unit, langSwitchOk, fontScaleRatio, a1Checks, totalFails, results }, null, 2),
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

  return { book: book.workDir, unit, langSwitchOk, fontScaleRatio, totalFails, results }
}

runMain(async () => {
  const args = parseArgs(process.argv.slice(2), {
    known: ['targets', 'book', 'unit', 'base-url', 'out', 'compare-root', 'art-root', 'widths', 'modes', 'langs', 'shots'],
  })
  const targets = resolveTargets(args)
  const baseUrl = String(args['base-url'] ?? 'http://127.0.0.1:4179').replace(/\/$/, '')
  const widths = String(args.widths ?? '360,1440').split(',').map(Number)
  const modes = String(args.modes ?? 'light,dark').split(',').map((m) => m.trim())
  const langs = String(args.langs ?? 'en,vi').split(',').map((l) => l.trim())
  const shots = args.shots !== 'no'
  const outRoot = path.resolve(args.out ?? path.join(WORKSPACE, '..', '_lab-audit'))
  assertOutsideRepo(outRoot, 'audit-lab --out')
  const compareRoot = args['compare-root'] ? path.resolve(args['compare-root']) : null
  if (compareRoot) assertOutsideRepo(compareRoot, 'audit-lab --compare-root')
  const artRoot = args['art-root'] ? path.resolve(args['art-root']) : null
  if (artRoot) assertOutsideRepo(artRoot, 'audit-lab --art-root')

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
          langs,
          shots,
          outRoot,
          compareRoot,
          artRoot,
        }),
      ),
    )
    const totalFails = outcomes.reduce((acc, o) => acc + o.totalFails, 0)
    const elapsed = ((Date.now() - t0) / 1000).toFixed(1)
    console.log(`\n=== audit-lab done in ${elapsed}s | totalFails=${totalFails} ===`)
    for (const o of outcomes) {
      console.log(`  ${o.book}/${o.unit}: fails=${o.totalFails}, langSwitchOk=${o.langSwitchOk}, fontScale=${o.fontScaleRatio?.pct ?? '-'}%`)
    }
    process.exit(totalFails === 0 ? 0 : 1)
  } finally {
    await browser.close().catch(() => {})
  }
})
