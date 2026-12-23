// grid-ebook.mjs — 8px grid, light/dark theme, SVG CTM (rotation-safe), scroll-frame, hit-target, WCAG AA contrast and reading-rule (reading-rules.mjs) auditor.
// Usage:
//   node tools/ebook-pipeline/grid-ebook.mjs --book N --chapter N [--base URL | --base-url URL]
//       [--widths 360,1440] [--modes light,dark] [--out DIR] [--pages all|id1,id2]
//       [--shots yes|no] [--min-chart-font 12] [--min-target 44]
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  adminClient,
  assertOutsideRepo,
  baseUrlFromArgs,
  bookFromArgs,
  findBook,
  parseArgs,
  parseStrictPositiveInt,
  runMain,
  unitTag,
} from './books.mjs'
import { login, waitForImages } from './browser.mjs'
import { collectReadingReport } from './reading-rules.mjs'
import { progressState, resetProgress } from './reset-progress.mjs'

runMain(async () => {
  const args = parseArgs(process.argv.slice(2), {
    known: ['book', 'chapter', 'base', 'base-url', 'widths', 'modes', 'out', 'pages', 'shots', 'min-chart-font', 'min-target', 'print'],
  })
  const book = bookFromArgs(args)
  let chapterNo
  try {
    chapterNo = parseStrictPositiveInt(args.chapter, '--chapter', { min: 1, max: book.chapterCount })
  } catch (err) {
    console.error(err.message)
    console.error(
      'usage: node tools/ebook-pipeline/grid-ebook.mjs --book N --chapter N [--base URL | --base-url URL] [--widths 360,1440] [--modes light,dark] [--out DIR] [--pages all|id,id] [--shots yes|no]',
    )
    process.exit(2)
  }
  const baseArg = args['base-url'] ?? args.base
  const base = baseUrlFromArgs({ 'base-url': baseArg }, book)
  const widths = (args.widths ?? '360,1440').split(',').map(Number)
  if (widths.some((w) => !Number.isFinite(w) || w <= 0)) throw new Error(`Invalid --widths: ${args.widths}`)
  const modes = (args.modes ?? 'light,dark').split(',').map((m) => m.trim())
  if (modes.some((m) => m !== 'light' && m !== 'dark')) throw new Error(`Invalid --modes: ${args.modes} (expected light,dark)`)
  const out = path.resolve(args.out ?? path.join(book.gateDir, 'grid', unitTag(chapterNo)))
  assertOutsideRepo(out, 'grid-ebook --out')
  let pageFilter = null
  if (args.pages !== undefined && args.pages !== 'all') {
    const rawParts = String(args.pages).split(',').map((s) => s.trim())
    if (rawParts.length === 0 || rawParts.some((s) => !s)) {
      console.error(`Invalid --pages value "${args.pages}": empty page ID or empty filter is not allowed (use "all" or comma-separated page IDs).`)
      process.exit(2)
    }
    pageFilter = new Set(rawParts)
  }
  const shots = args.shots !== 'no'
  const MIN_FONT = Number(args['min-chart-font'] ?? 12)
  const MIN_TARGET = Number(args['min-target'] ?? 44)

  const { require, admin, sb, repo, user, projectRef } = await adminClient({ book, requireExplicitTarget: true })
  const grid = await import(pathToFileURL(path.join(repo, 'scripts/verify-screen-grid.mjs')))
  const bookRow = await findBook(sb, book)
  const { data: chapter, error } = await sb
    .from('ebook_chapters')
    .select('id,published_revision_id')
    .eq('ebook_id', bookRow.id)
    .eq('chapter_number', chapterNo)
    .is('deleted_at', null)
    .single()
  if (error) throw error
  if (!chapter.published_revision_id) throw new Error(`Chapter ${chapterNo} has no published_revision_id`)
  const { data: rev, error: revErr } = await sb.from('ebook_chapter_revisions').select('document_json').eq('id', chapter.published_revision_id).single()
  if (revErr) throw revErr
  const doc = rev.document_json
  const pageIds = doc.pages.map((p) => p.pageId)
  if (pageFilter) {
    const unknownPages = [...pageFilter].filter((id) => !pageIds.includes(id))
    if (unknownPages.length > 0) {
      console.error(`Unknown --pages ID(s) not in chapter ${chapterNo} active revision: ${unknownPages.join(', ')} (available: ${pageIds.join(', ')})`)
      process.exit(2)
    }
  }

  const baseline = await progressState(sb, user.id, bookRow.id, { chapterId: chapter.id })
  if (!baseline.ok) {
    throw new Error(
      `Refusing grid audit on dirty baseline for user ${user.id} / book ${bookRow.id} / chapter ${chapter.id}: ` +
        `activeAnswers=${baseline.activeAnswersCount}, dirtyChapters=${baseline.dirtyChapters?.length ?? 0}, dirtyBook=${baseline.dirtyBook?.length ?? 0}.`,
    )
  }

  fs.mkdirSync(out, { recursive: true })
  let chartCount = 0
  const scan = (x) => {
    if (!x || typeof x !== 'object') return
    if (x.kind === 'chart' && x.payload) chartCount++
    if (x.chart && x.chart.chartType) chartCount++
    Object.values(x).forEach(scan)
  }
  scan(doc)
  console.log(`book ${book.number} chapter ${chapterNo}: ${pageIds.length} pages, ${chartCount} charts, base ${base}, out ${out}`)

  const KINDS = ['A-odd', 'B', 'C', 'D', 'B-ext']
  const browser = await require('@playwright/test').chromium.launch()
  const summary = []
  const papers = {}
  let failed = 0
  let runError = null
  try {
    for (const width of widths) {
      for (const mode of modes) {
        const tag = `${width}-${mode}`
        const errors = []
        const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce', colorScheme: mode })
        page.on('pageerror', (e) => errors.push(e.message))
        await login(page, base, admin, { expectedProjectRef: projectRef })
        await page.goto(`${base}/ebooks/${bookRow.id}/chapters/${chapter.id}`)
        await page.waitForFunction(
          ({ ids, charts }) => ids.every((id) => document.querySelector(`[data-page-id="${id}"]`)) && document.querySelectorAll('figure[data-chart] svg[role=img]').length >= charts,
          { ids: pageIds, charts: chartCount },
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
        const imagesReady = await waitForImages(page)
        const decodeFailures = await page.evaluate(async () => {
          await document.fonts.ready
          const bad = []
          for (const img of [...document.querySelectorAll('[data-book] img')]) {
            if (!img.complete || img.naturalWidth === 0) {
              bad.push(`broken:${img.alt || img.src.slice(0, 60)}`)
              continue
            }
            try {
              await img.decode()
            } catch (e) {
              bad.push(`decode:${img.alt || img.src.slice(0, 60)}:${String(e)}`)
            }
          }
          scrollTo(0, 0)
          return bad
        })
        let prev = ''
        let stable = 0
        for (let i = 0; i < 40 && stable < 3; i++) {
          await page.waitForTimeout(350)
          const snap = await page.evaluate(() =>
            JSON.stringify([
              document.fonts.status,
              ...[...document.querySelectorAll('[data-page-id],figure[data-chart] svg,figure[data-chart] text')].map((x) => [
                x.textContent.length,
                x.getBoundingClientRect(),
              ]),
            ]),
          )
          stable = snap === prev ? stable + 1 : 0
          prev = snap
        }
        if (stable < 3) throw new Error(`${tag}: geometry never settled`)
        if (errors.length) throw new Error(`${tag}: JS error: ${errors.join(' | ')}`)

        const raw = await page.evaluate(grid.collectGridReport)
        const result = grid.classifyGrid(raw)
        const reading = (await page.evaluate(collectReadingReport)).filter((entry) => !pageFilter || pageFilter.has(entry.page))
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
        const allItems = [...result.failures, ...result.warnings]
        const scopedAll = pageFilter ? allItems.filter((e) => pageFilter.has(locate(e.box))) : allItems
        const counts = Object.fromEntries(KINDS.map((k) => [k, scopedAll.filter((e) => e.kind === k).length]))
        const byPage = {}
        for (const e of scopedAll) {
          const pid = locate(e.box)
          byPage[pid] ??= Object.fromEntries(KINDS.map((x) => [x, 0]))
          byPage[pid][e.kind]++
        }
        const halvesByPage = {}
        for (const e of result.halves) {
          const pid = locate(e.box)
          if (pageFilter && !pageFilter.has(pid)) continue
          halvesByPage[pid] = (halvesByPage[pid] ?? 0) + 1
        }

        const probe = await page.evaluate(
          async ({ minFont, minTarget, filter }) => {
            const inScope = (el) => {
              const pg = el.closest('[data-page-id]')
              return pg && (!filter || filter.includes(pg.dataset.pageId)) ? pg.dataset.pageId : null
            }
            // Convert ANY CSS color (oklch, lab, color(display-p3 ...), rgb, rgba, hsl, named) into exact sRGBA via OffscreenCanvas.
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
            const paperOf = (pg) => {
              const rawBg = getComputedStyle(pg.querySelector('[data-object]') ?? pg).backgroundColor
              const rgba = parseColor(rawBg)
              return { raw: rawBg, rgba, lum: lum(rgba) }
            }

            // Rotation-safe CTM vector length measurement (handles -90deg Y-axis labels cleanly).
            const ctmScale = (m) => ({ sx: Math.hypot(m.a, m.b), sy: Math.hypot(m.c, m.d) })

            const charts = [...document.querySelectorAll('figure[data-chart]')]
              .map((f) => {
                const pid = inScope(f)
                if (!pid) return null
                const svg = f.querySelector('svg[role=img]')
                if (!svg) return { pid, id: f.dataset.chart, error: 'no svg', fails: ['no svg'] }
                const ctm = svg.getScreenCTM()
                const vb = svg.viewBox.baseVal
                const r = svg.getBoundingClientRect()
                const rootScale = ctmScale(ctm)
                const texts = [...svg.querySelectorAll('text')].map((t) => {
                  const tc = ctmScale(t.getScreenCTM())
                  return parseFloat(getComputedStyle(t).fontSize) * Math.min(tc.sx, tc.sy)
                })
                const minText = texts.length ? Math.min(...texts) : null
                const scale = Math.min(rootScale.sx, rootScale.sy)
                const fails = []
                if (Math.abs(rootScale.sx - rootScale.sy) > 0.01) {
                  fails.push(`non-uniform ${rootScale.sx.toFixed(3)}×${rootScale.sy.toFixed(3)}`)
                }
                if (scale < 0.99) fails.push(`shrunk ${scale.toFixed(3)}`)
                if (minText !== null && minText < minFont - 0.01) fails.push(`text ${minText.toFixed(2)}px`)
                return {
                  pid,
                  id: f.dataset.chart,
                  type: f.dataset.chartType,
                  option: Boolean(f.closest('[data-chart-option]')),
                  box: [r.width, r.height],
                  viewBox: [vb.width, vb.height],
                  ctm: [rootScale.sx, rootScale.sy],
                  minText,
                  maxHeight: getComputedStyle(svg).maxHeight,
                  fails,
                }
              })
              .filter(Boolean)

            // Distinguish intentional horizontal scroll frames ([data-chart-frame] / overflow-x: auto|scroll) from clipping:
            // check vertical clipping always, and scroll horizontally to maxScroll before checking rightmost mark visibility!
            const frames = [...document.querySelectorAll('[data-page-id] *')]
              .filter((e) => inScope(e) && (e.hasAttribute('data-chart-frame') || ['auto', 'scroll'].includes(getComputedStyle(e).overflowX)))
              .map((e) => {
                const cs = getComputedStyle(e)
                const isDeclaredScrollFrame = e.hasAttribute('data-chart-frame') || ['auto', 'scroll'].includes(cs.overflowX)
                e.scrollLeft = 0
                const fr = e.getBoundingClientRect()
                const fails = []
                if (!isDeclaredScrollFrame && e.scrollWidth > e.clientWidth + 1) fails.push(`scroll ${e.scrollWidth}>${e.clientWidth}`)
                if (e.scrollHeight > e.clientHeight + 1) fails.push(`clipped height ${e.clientHeight}<${e.scrollHeight}`)
                const svg = e.querySelector('svg[role=img]')
                let lastAtMaxScroll = null
                if (svg) {
                  const maxScroll = Math.max(0, e.scrollWidth - e.clientWidth)
                  if (maxScroll > 0) e.scrollLeft = maxScroll
                  const frMax = e.getBoundingClientRect()
                  const marks = [...svg.querySelectorAll('[data-chart-mark], text')]
                  if (marks.length > 0) {
                    const right = Math.max(...marks.map((x) => x.getBoundingClientRect().right))
                    lastAtMaxScroll = right
                    if (right > frMax.right + 1) {
                      fails.push(`last mark at ${right.toFixed(1)} > frame ${frMax.right.toFixed(1)} even at max scroll (${maxScroll}px)`)
                    }
                  }
                  const sr = svg.getBoundingClientRect()
                  const shownHeight = Math.min(sr.bottom, fr.bottom) - Math.max(sr.top, fr.top)
                  if (sr.height < 8 || shownHeight < sr.height - 1) {
                    fails.push(`chart shown ${Math.max(0, shownHeight).toFixed(1)} of ${sr.height.toFixed(1)} px high`)
                  }
                  e.scrollLeft = 0
                }
                return {
                  pid: inScope(e),
                  cls: String(e.className).slice(0, 60),
                  client: e.clientWidth,
                  scroll: e.scrollWidth,
                  declaredScroll: isDeclaredScrollFrame,
                  lastAtMaxScroll,
                  fails,
                }
              })

            const targets = []
            for (const b of document.querySelectorAll('[data-page-id] button, [data-page-id] [role=button], [data-page-id] input[type=checkbox], [data-page-id] input[type=radio]')) {
              if (!inScope(b)) continue
              const cs = getComputedStyle(b)
              if (cs.visibility === 'hidden' || cs.display === 'none' || b.closest('.sr-only,[aria-hidden=true]')) continue
              b.scrollIntoView({ block: 'center', inline: 'center' })
              const restore = b.style.pointerEvents
              if (b.disabled) b.style.setProperty('pointer-events', 'auto', 'important')
              const r = b.getBoundingClientRect()
              if (!r.width || !r.height) continue
              const cx = r.x + r.width / 2
              const cy = r.y + r.height / 2
              let h = 0
              let w = 0
              for (let d = -60; d <= 60; d++) {
                const ey = document.elementFromPoint(cx, cy + d)
                if (ey && (ey === b || b.contains(ey))) h++
                const ex = document.elementFromPoint(cx + d, cy)
                if (ex && (ex === b || b.contains(ex))) w++
              }
              b.style.pointerEvents = restore
              const label = (b.getAttribute('aria-label') ?? b.textContent ?? '').trim().slice(0, 30)
              const fails = []
              if (h < minTarget) fails.push(`hit height ${h}`)
              if (w < minTarget && r.width < 121) fails.push(`hit width ${w}`)
              targets.push({ pid: inScope(b), label, box: [r.width, r.height], hit: [w, h], disabled: b.disabled === true, fails })
            }
            scrollTo(0, 0)

            const textEls = []
            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
            for (let n = walker.nextNode(); n; n = walker.nextNode()) {
              if (!n.textContent.trim()) continue
              const el = n.parentElement
              if (!el || !inScope(el) || el.closest('svg,.sr-only,[aria-hidden=true]')) continue
              const cs = getComputedStyle(el)
              if (cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) continue
              textEls.push(el)
            }
            const contrast = []
            const pixel = []
            for (const el of new Set(textEls)) {
              const cs = getComputedStyle(el)
              const strokeWidth = parseFloat(cs.webkitTextStrokeWidth) || 0
              const strokeParsed = parseColor(cs.webkitTextStrokeColor)
              const fgRaw = strokeWidth >= 1 && strokeParsed.a >= 0.99 ? cs.webkitTextStrokeColor : cs.color
              const fgParsed = parseColor(fgRaw)
              if (fgParsed.a <= 0) continue
              const size = parseFloat(cs.fontSize)
              const bold = Number(cs.fontWeight) >= 700
              const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5
              const layers = []
              let baseBg = null
              let decorated = false
              const er = el.getBoundingClientRect()
              for (let a = el; a; a = a.parentElement) {
                for (const sib of a.children) {
                  if (sib.contains(el)) continue
                  if (!['svg', 'img'].includes(sib.tagName.toLowerCase())) continue
                  if (getComputedStyle(sib).position !== 'absolute' || sib.getAttribute('aria-hidden') !== 'true') continue
                  const sr = sib.getBoundingClientRect()
                  if (sr.left <= er.left && sr.right >= er.right && sr.top <= er.top && sr.bottom >= er.bottom) decorated = true
                }
                const c = parseColor(getComputedStyle(a).backgroundColor)
                if (c.a >= 0.99) {
                  baseBg = c
                  break
                } else if (c.a > 0) {
                  layers.push(c)
                }
                if (decorated) break
              }
              const label = el.textContent.trim().slice(0, 24)
              if (decorated) {
                el.dataset.gridEbookPixel = String(pixel.length)
                pixel.push({ pid: inScope(el), label, fgRgba: fgParsed, fg: fgRaw, need, size })
                continue
              }
              if (!baseBg) baseBg = dark ? { r: 15, g: 15, b: 18, a: 1 } : { r: 255, g: 255, b: 255, a: 1 }
              let effectiveBg = baseBg
              for (let i = layers.length - 1; i >= 0; i--) {
                effectiveBg = compositeOver(layers[i], effectiveBg)
              }
              const effectiveFg = fgParsed.a < 0.99 ? compositeOver(fgParsed, effectiveBg) : fgParsed
              const value = ratio(effectiveFg, effectiveBg)
              if (value < need - 0.005) {
                contrast.push({
                  pid: inScope(el),
                  label,
                  fg: `rgb(${Math.round(effectiveFg.r)}, ${Math.round(effectiveFg.g)}, ${Math.round(effectiveFg.b)})`,
                  bg: `rgb(${Math.round(effectiveBg.r)}, ${Math.round(effectiveBg.g)}, ${Math.round(effectiveBg.b)})`,
                  value: Number(value.toFixed(2)),
                  need,
                })
              }
            }
            const scopedPages = [...document.querySelectorAll('[data-page-id]')].filter((pg) => !filter || filter.includes(pg.dataset.pageId))
            return {
              dark,
              paper: scopedPages.map(paperOf),
              charts,
              frames,
              targets,
              contrast,
              pixel,
              scrollWidth: document.documentElement.scrollWidth,
            }
          },
          { minFont: MIN_FONT, minTarget: MIN_TARGET, filter: pageFilter ? [...pageFilter] : null },
        )

        const pixelResults = []
        for (let i = 0; i < probe.pixel.length; i++) {
          const sel = `[data-grid-ebook-pixel="${i}"]`
          const box = await page.evaluate((s) => {
            const el = document.querySelector(s)
            el.scrollIntoView({ block: 'center' })
            el.dataset.gridEbookColor = el.style.color
            el.style.setProperty('color', 'transparent', 'important')
            el.style.setProperty('text-shadow', 'none', 'important')
            el.style.setProperty('-webkit-text-stroke-color', 'transparent', 'important')
            const r = el.getBoundingClientRect()
            return { x: r.x, y: r.y, width: r.width, height: r.height }
          }, sel)
          const png = await page.screenshot({ clip: box })
          await page.evaluate((s) => {
            const el = document.querySelector(s)
            el.style.color = el.dataset.gridEbookColor
            el.style.removeProperty('text-shadow')
            el.style.removeProperty('-webkit-text-stroke-color')
          }, sel)
          const fgRgba = probe.pixel[i].fgRgba
          const { min, worst } = await page.evaluate(
            async ({ data, fg }) => {
              const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
              const canvas = new OffscreenCanvas(img.width, img.height)
              const ctx = canvas.getContext('2d')
              ctx.drawImage(img, 0, 0)
              const px = ctx.getImageData(0, 0, img.width, img.height).data
              const lin = (c) => {
                const s = c / 255
                return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
              }
              const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
              let min = Infinity
              let worst = null
              for (let p = 0; p < px.length; p += 4) {
                const br = px[p]
                const bg = px[p + 1]
                const bb = px[p + 2]
                const fr = fg.r * fg.a + br * (1 - fg.a)
                const fgC = fg.g * fg.a + bg * (1 - fg.a)
                const fb = fg.b * fg.a + bb * (1 - fg.a)
                const lf = lum(fr, fgC, fb)
                const lb = lum(br, bg, bb)
                const [x, y] = [lf, lb].sort((a, b) => b - a)
                const v = (x + 0.05) / (y + 0.05)
                if (v < min) {
                  min = v
                  worst = `#${[br, bg, bb].map((c) => c.toString(16).padStart(2, '0')).join('')}`
                }
              }
              return { min, worst }
            },
            { data: png.toString('base64'), fg: fgRgba },
          )
          pixelResults.push({
            ...probe.pixel[i],
            min: Number(min.toFixed(2)),
            worst,
            fails: min < probe.pixel[i].need - 0.005 ? [`pixel contrast ${min.toFixed(2)} on ${worst}`] : [],
          })
        }
        await page.evaluate(() => scrollTo(0, 0))

        const themeFails = []
        if (probe.dark !== (mode === 'dark')) themeFails.push(`html.dark=${probe.dark}`)
        for (const p of probe.paper) {
          if ((mode === 'dark') !== p.lum < 0.25) themeFails.push(`paper ${p.raw} (lum=${p.lum.toFixed(3)}) in ${mode}`)
        }
        papers[width] ??= {}
        papers[width][mode] = probe.paper[0]?.raw

        const section = {
          grid: counts,
          gridByPage: byPage,
          halvesByPage,
          off8: raw.off8,
          aHalf: result.halves.length,
          exempt: result.exempt.length,
          imagesReady,
          decodeFailures,
          charts: probe.charts,
          frames: probe.frames,
          targets: probe.targets,
          contrast: probe.contrast,
          pixel: pixelResults,
          theme: themeFails,
          reading,
          docScrollWidth: probe.scrollWidth,
        }
        const failList = [
          ...(!imagesReady ? ['waitForImages returned false (broken or incomplete image)'] : []),
          ...decodeFailures.map((f) => `image: ${f}`),
          ...KINDS.filter((k) => k !== 'B-ext' && counts[k] > 0).map((k) => `grid ${k} ${counts[k]}`),
          ...probe.charts.flatMap((c) => c.fails.map((f) => `chart ${c.pid} ${c.id}: ${f}`)),
          ...probe.frames.flatMap((c) => c.fails.map((f) => `frame ${c.pid}: ${f}`)),
          ...probe.targets.flatMap((c) => c.fails.map((f) => `target ${c.pid} "${c.label}": ${f}`)),
          ...probe.contrast.map((c) => `contrast ${c.pid} "${c.label}" ${c.value}<${c.need} (${c.fg} on ${c.bg})`),
          ...pixelResults.flatMap((c) => c.fails.map((f) => `pixel ${c.pid} "${c.label}": ${f}`)),
          ...reading.map((entry) => `reading ${entry.rule} ${entry.page}: ${entry.delta} "${entry.text}"`),
          ...themeFails.map((f) => `theme: ${f}`),
          ...(probe.scrollWidth > width ? [`document scrollWidth ${probe.scrollWidth} > ${width}`] : []),
        ]
        section.fails = failList
        fs.writeFileSync(path.join(out, `${tag}.json`), JSON.stringify({ raw, result, ...section }, null, 1))
        summary.push({ tag, counts, fails: failList, charts: probe.charts.length, targets: probe.targets.length })
        failed += failList.length
        console.log(`${tag}: grid ${KINDS.map((k) => `${k}=${counts[k]}`).join(' ')} · charts ${probe.charts.length} · targets ${probe.targets.length} · fails ${failList.length}`)
        for (const f of failList.slice(0, Number(args.print ?? 40))) console.log(`  ✗ ${f}`)

        if (shots) {
          const marks = result.failures.filter((e) => !pageFilter || pageFilter.has(locate(e.box))).map((e, i) => ({ ...e.box, n: i + 1 }))
          await page.screenshot({ path: path.join(out, `${tag}.png`) })
          await page.evaluate(() => {
            for (const el of document.querySelectorAll('body *')) if (!el.closest('[data-page-id]') && ['sticky', 'fixed'].includes(getComputedStyle(el).position)) el.style.visibility = 'hidden'
          })
          const boxes = await page.evaluate(() =>
            [...document.querySelectorAll('[data-page-id]')].map((e) => {
              const r = e.getBoundingClientRect()
              return { id: e.dataset.pageId, x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height }
            }),
          )
          for (const g of [false, true]) {
            if (g) {
              await page.evaluate(grid.drawGridOverlay, { marks })
              await page.evaluate(() =>
                Object.assign(document.querySelector('#__grid_overlay').style, {
                  position: 'absolute',
                  inset: '0 auto auto 0',
                  width: `${document.documentElement.scrollWidth}px`,
                  height: `${document.documentElement.scrollHeight}px`,
                }),
              )
            }
            for (const b of boxes) {
              if (pageFilter && !pageFilter.has(b.id)) continue
              const ok = await page.evaluate((m) => document.documentElement.classList.contains('dark') === (m === 'dark'), mode)
              if (!ok) throw new Error(`${tag}: theme drifted before the shot of ${b.id}`)
              await page.screenshot({ path: path.join(out, `${b.id}-${tag}${g ? '-grid' : ''}.png`), clip: { x: b.x, y: b.y, width: b.width, height: b.height }, fullPage: true })
            }
          }
        }
        await page.close()
      }
    }
    for (const [w, pair] of Object.entries(papers)) {
      if (pair.light && pair.dark && pair.light === pair.dark) {
        failed++
        summary.push({ tag: `${w}-theme`, counts: {}, fails: [`light and dark papers are both ${pair.light}`] })
        console.log(`  ✗ ${w}: light and dark papers are both ${pair.light}`)
      }
    }
  } catch (err) {
    runError = err
  } finally {
    await browser.close().catch(() => {})
    const reset = await resetProgress(sb, user.id, bookRow.id, { chapterId: chapter.id })
    const after = await progressState(sb, user.id, bookRow.id, { chapterId: chapter.id })
    if (!reset.ok || !after.ok) {
      failed++
      summary.push({ tag: 'cleanup', counts: {}, fails: [`progress cleanup failed: ${JSON.stringify({ reset, after })}`] })
      console.error('  ✗ cleanup failed:', JSON.stringify({ reset, after }))
    }
  }

  if (runError) throw runError

  const lines = [
    `# grid-ebook — book ${book.number} chapter ${chapterNo}`,
    '',
    `base ${base} · ${new Date().toISOString()} · pages ${pageFilter ? [...pageFilter].join(',') : 'all'} · min chart font ${MIN_FONT} · min target ${MIN_TARGET}`,
    '',
    `|Run|${KINDS.join('|')}|Charts|Targets|Fails|`,
    `|---|${KINDS.map(() => '---').join('|')}|---|---|---|`,
    ...summary.map((s) => `|${s.tag}|${KINDS.map((k) => s.counts[k] ?? '').join('|')}|${s.charts ?? ''}|${s.targets ?? ''}|${s.fails.length}|`),
    '',
    ...summary.flatMap((s) => (s.fails.length ? [`## ${s.tag}`, ...s.fails.map((f) => `- ${f}`), ''] : [])),
  ]
  fs.writeFileSync(path.join(out, 'summary.md'), lines.join('\n'))
  console.log(failed ? `FAIL ${failed}` : 'PASS')
  process.exit(failed ? 1 : 0)
})
