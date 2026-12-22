// grid-ebook.mjs — 8px grid, light/dark theme, SVG CTM 1:1, scroll-frame, hit-target and WCAG AA contrast auditor.
// Usage:
//   node tools/ebook-pipeline/grid-ebook.mjs --book N --chapter N [--base http://localhost:4181]
//       [--widths 360,1440] [--modes light,dark] [--out DIR] [--pages all|id1,id2]
//       [--shots yes|no] [--min-chart-font 12] [--min-target 44]
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { adminClient, findBook, getBook } from './books.mjs'
import { login, waitForImages } from './browser.mjs'

async function bookRow(sb, n) {
  try {
    return await findBook(sb, getBook(n))
  } catch {
    const { data, error } = await sb.from('ebooks').select('id').eq('template_key', `korean-general/book-${n}`).is('deleted_at', null).order('created_at').limit(1).single()
    if (error) throw error
    return data
  }
}

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, all) => (cur.startsWith('--') ? [...acc, [cur.slice(2), all[i + 1]?.startsWith('--') || all[i + 1] === undefined ? 'yes' : all[i + 1]]] : acc), []),
)
const bookNo = Number(args.book)
const chapterNo = Number(args.chapter)
if (!bookNo || !chapterNo) {
  console.error('usage: node tools/ebook-pipeline/grid-ebook.mjs --book N --chapter N [--base URL] [--widths 360,1440] [--modes light,dark] [--out DIR] [--pages all|id,id] [--shots yes|no]')
  process.exit(2)
}
const base = args.base ?? 'http://localhost:4181'
const widths = (args.widths ?? '360,1440').split(',').map(Number)
const modes = (args.modes ?? 'light,dark').split(',')
const out = path.resolve(args.out ?? `grid-ebook-b${bookNo}-c${chapterNo}`)
const pageFilter = !args.pages || args.pages === 'all' ? null : new Set(args.pages.split(','))
const shots = args.shots !== 'no'
const MIN_FONT = Number(args['min-chart-font'] ?? 12)
const MIN_TARGET = Number(args['min-target'] ?? 44)
fs.mkdirSync(out, { recursive: true })

const { require, admin, sb, repo } = await adminClient()
const grid = await import(pathToFileURL(path.join(repo, 'scripts/verify-screen-grid.mjs')))
const book = await bookRow(sb, bookNo)
const { data: chapter, error } = await sb
  .from('ebook_chapters')
  .select('id,published_revision_id')
  .eq('ebook_id', book.id)
  .eq('chapter_number', chapterNo)
  .is('deleted_at', null)
  .single()
if (error) throw error
const { data: rev, error: revErr } = await sb.from('ebook_chapter_revisions').select('document_json').eq('id', chapter.published_revision_id).single()
if (revErr) throw revErr
const doc = rev.document_json
const pageIds = doc.pages.map((p) => p.pageId)
let chartCount = 0
const scan = (x) => {
  if (!x || typeof x !== 'object') return
  if (x.kind === 'chart' && x.payload) chartCount++
  if (x.chart && x.chart.chartType) chartCount++
  Object.values(x).forEach(scan)
}
scan(doc)
console.log(`book ${bookNo} chapter ${chapterNo}: ${pageIds.length} pages, ${chartCount} charts, base ${base}, out ${out}`)

const KINDS = ['A-odd', 'B', 'C', 'D', 'B-ext']
const browser = await require('@playwright/test').chromium.launch()
const summary = []
const papers = {}
let failed = 0
try {
  for (const width of widths) {
    for (const mode of modes) {
      const tag = `${width}-${mode}`
      const errors = []
      const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce', colorScheme: mode })
      page.on('pageerror', (e) => errors.push(e.message))
      await login(page, base, admin)
      await page.goto(`${base}/ebooks/${book.id}/chapters/${chapter.id}`)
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
      await waitForImages(page)
      await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all([...document.images].map((i) => i.decode().catch(() => null)))
        scrollTo(0, 0)
      })
      let prev = ''
      let stable = 0
      for (let i = 0; i < 40 && stable < 3; i++) {
        await page.waitForTimeout(350)
        const snap = await page.evaluate(() =>
          JSON.stringify([document.fonts.status, ...[...document.querySelectorAll('[data-page-id],figure[data-chart] svg,figure[data-chart] text')].map((x) => [x.textContent.length, x.getBoundingClientRect()])]),
        )
        stable = snap === prev ? stable + 1 : 0
        prev = snap
      }
      if (stable < 3) throw new Error(`${tag}: geometry never settled`)
      if (errors.length) throw new Error(`${tag}: JS error: ${errors.join(' | ')}`)

      const raw = await page.evaluate(grid.collectGridReport)
      const result = grid.classifyGrid(raw)
      const all = [...result.failures, ...result.warnings]
      const counts = Object.fromEntries(KINDS.map((k) => [k, all.filter((e) => e.kind === k).length]))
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
      const byPage = {}
      for (const e of all) {
        const pid = locate(e.box)
        byPage[pid] ??= Object.fromEntries(KINDS.map((x) => [x, 0]))
        byPage[pid][e.kind]++
      }
      const halvesByPage = {}
      for (const e of result.halves) halvesByPage[locate(e.box)] = (halvesByPage[locate(e.box)] ?? 0) + 1

      const probe = await page.evaluate(
        async ({ minFont, minTarget, filter }) => {
          const inScope = (el) => {
            const pg = el.closest('[data-page-id]')
            return pg && (!filter || filter.includes(pg.dataset.pageId)) ? pg.dataset.pageId : null
          }
          const parse = (c) => {
            const v = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0]
            return { r: v[0], g: v[1], b: v[2], a: v.length > 3 ? v[3] : 1 }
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
          const papers = [...document.querySelectorAll('[data-page-id] [data-object], [data-page-id] > section')].map((e) => getComputedStyle(e).backgroundColor)
          const paperOf = (pg) => getComputedStyle(pg.querySelector('[data-object]') ?? pg).backgroundColor

          const charts = [...document.querySelectorAll('figure[data-chart]')]
            .map((f) => {
              const pid = inScope(f)
              if (!pid) return null
              const svg = f.querySelector('svg[role=img]')
              if (!svg) return { pid, id: f.dataset.chart, error: 'no svg' }
              const ctm = svg.getScreenCTM()
              const vb = svg.viewBox.baseVal
              const r = svg.getBoundingClientRect()
              const texts = [...svg.querySelectorAll('text')].map((t) => parseFloat(getComputedStyle(t).fontSize) * t.getScreenCTM().a)
              const minText = texts.length ? Math.min(...texts) : null
              const scale = Math.min(ctm.a, ctm.d)
              const fails = []
              if (Math.abs(ctm.a - ctm.d) > 0.01) fails.push(`non-uniform ${ctm.a.toFixed(3)}×${ctm.d.toFixed(3)}`)
              if (scale < 0.99) fails.push(`shrunk ${scale.toFixed(3)}`)
              if (minText !== null && minText < minFont - 0.01) fails.push(`text ${minText.toFixed(2)}px`)
              return {
                pid,
                id: f.dataset.chart,
                type: f.dataset.chartType,
                option: Boolean(f.closest('[data-chart-option]')),
                box: [r.width, r.height],
                viewBox: [vb.width, vb.height],
                ctm: [ctm.a, ctm.d],
                minText,
                maxHeight: getComputedStyle(svg).maxHeight,
                fails,
              }
            })
            .filter(Boolean)

          const frames = [...document.querySelectorAll('[data-page-id] *')]
            .filter((e) => inScope(e) && (e.hasAttribute('data-chart-frame') || ['auto', 'scroll'].includes(getComputedStyle(e).overflowX)))
            .map((e) => {
              e.scrollLeft = 0
              const fr = e.getBoundingClientRect()
              const fails = []
              if (e.scrollWidth > e.clientWidth + 1) fails.push(`scroll ${e.scrollWidth}>${e.clientWidth}`)
              if (e.scrollHeight > e.clientHeight + 1) fails.push(`clipped height ${e.clientHeight}<${e.scrollHeight}`)
              const svg = e.querySelector('svg[role=img]')
              let last = null
              if (svg) {
                const marks = [...svg.querySelectorAll('[data-chart-mark], text')]
                const right = Math.max(...marks.map((x) => x.getBoundingClientRect().right))
                last = right
                if (right > fr.right + 1) fails.push(`last column at ${right.toFixed(1)} > frame ${fr.right.toFixed(1)}`)
                const sr = svg.getBoundingClientRect()
                const shownHeight = Math.min(sr.bottom, fr.bottom) - Math.max(sr.top, fr.top)
                if (sr.height < 8 || shownHeight < sr.height - 1) fails.push(`chart shown ${Math.max(0, shownHeight).toFixed(1)} of ${sr.height.toFixed(1)} px high`)
              }
              return { pid: inScope(e), cls: String(e.className).slice(0, 60), client: e.clientWidth, scroll: e.scrollWidth, last, fails }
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
            const fgColor = strokeWidth >= 1 && parse(cs.webkitTextStrokeColor).a >= 0.99 ? cs.webkitTextStrokeColor : cs.color
            const fg = parse(fgColor)
            if (fg.a === 0) continue
            const size = parseFloat(cs.fontSize)
            const bold = Number(cs.fontWeight) >= 700
            const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5
            let bg = null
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
              const c = parse(getComputedStyle(a).backgroundColor)
              if (c.a >= 0.99) {
                bg = c
                break
              }
              if (decorated) break
            }
            const label = el.textContent.trim().slice(0, 24)
            if (decorated) {
              el.dataset.gridEbookPixel = String(pixel.length)
              pixel.push({ pid: inScope(el), label, fg: fgColor, need, size })
              continue
            }
            if (!bg) continue
            const value = ratio(fg, bg)
            if (value < need - 0.005) contrast.push({ pid: inScope(el), label, fg: fgColor, bg: `rgb(${bg.r}, ${bg.g}, ${bg.b})`, value: Number(value.toFixed(2)), need })
          }
          return { dark, papers, paper: [...document.querySelectorAll('[data-page-id]')].map(paperOf), charts, frames, targets, contrast, pixel, scrollWidth: document.documentElement.scrollWidth }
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
        const fg = probe.pixel[i].fg.match(/[\d.]+/g).map(Number)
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
            const lf = lum(fg[0], fg[1], fg[2])
            let min = Infinity
            let worst = null
            for (let p = 0; p < px.length; p += 4) {
              const lb = lum(px[p], px[p + 1], px[p + 2])
              const [x, y] = [lf, lb].sort((a, b) => b - a)
              const v = (x + 0.05) / (y + 0.05)
              if (v < min) {
                min = v
                worst = `#${[px[p], px[p + 1], px[p + 2]].map((c) => c.toString(16).padStart(2, '0')).join('')}`
              }
            }
            return { min, worst }
          },
          { data: png.toString('base64'), fg },
        )
        pixelResults.push({ ...probe.pixel[i], min: Number(min.toFixed(2)), worst, fails: min < probe.pixel[i].need - 0.005 ? [`pixel contrast ${min.toFixed(2)} on ${worst}`] : [] })
      }
      await page.evaluate(() => scrollTo(0, 0))

      const themeFails = []
      if (probe.dark !== (mode === 'dark')) themeFails.push(`html.dark=${probe.dark}`)
      const lumOf = (c) => {
        const v = c.match(/[\d.]+/g).map(Number)
        return (v[0] + v[1] + v[2]) / 3
      }
      for (const p of probe.paper) if ((mode === 'dark') !== lumOf(p) < 128) themeFails.push(`paper ${p} in ${mode}`)
      papers[width] ??= {}
      papers[width][mode] = probe.paper[0]

      const section = {
        grid: counts,
        gridByPage: byPage,
        halvesByPage,
        off8: raw.off8,
        aHalf: result.halves.length,
        exempt: result.exempt.length,
        charts: probe.charts,
        frames: probe.frames,
        targets: probe.targets,
        contrast: probe.contrast,
        pixel: pixelResults,
        theme: themeFails,
        docScrollWidth: probe.scrollWidth,
      }
      const failList = [
        ...KINDS.filter((k) => k !== 'B-ext' && counts[k] > 0).map((k) => `grid ${k} ${counts[k]}`),
        ...probe.charts.flatMap((c) => c.fails.map((f) => `chart ${c.pid} ${c.id}: ${f}`)),
        ...probe.frames.flatMap((c) => c.fails.map((f) => `frame ${c.pid}: ${f}`)),
        ...probe.targets.flatMap((c) => c.fails.map((f) => `target ${c.pid} "${c.label}": ${f}`)),
        ...probe.contrast.map((c) => `contrast ${c.pid} "${c.label}" ${c.value}<${c.need} (${c.fg} on ${c.bg})`),
        ...pixelResults.flatMap((c) => c.fails.map((f) => `pixel ${c.pid} "${c.label}": ${f}`)),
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
        const marks = result.failures.map((e, i) => ({ ...e.box, n: i + 1 }))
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
} finally {
  await browser.close()
}

const lines = [
  `# grid-ebook — book ${bookNo} chapter ${chapterNo}`,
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
