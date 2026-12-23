// check-layout-fields.mjs — Measure on production build that every declared layout field
// (K42 translationPlacement, K43 widthPercent on the picture itself, K49 example-box columns, K51 exercise-fill columns,
//  K50 example-only fill, K52 3-column frames, K53 lines[].bullet, K54 group materials, K55 inline prompts,
//  K56 target labels, match wordBank + labelHidden) renders as specified at 1440 px and collapses properly at 360 px,
// K57–K69 (print-layout-checks.mjs), plus the KGIU print details that no field declares (print-detail-checks.mjs), the line-flow rules (reading-flow-checks.mjs)
// and the contrast of every text with its background, light and dark, in each language (text-contrast-checks.mjs).
// Usage:
//   EBOOK_WORKSPACE=<dir> node tools/ebook-pipeline/check-layout-fields.mjs [--targets beginner/unit-02,...]
//     [--base-url http://127.0.0.1:4191] [--workspace <dir>, instead of EBOOK_WORKSPACE] [--widths 1440,360]
//     [--mode reading]  the same chapters in reading mode: translations, overflow and item pictures only
//     [--art-root <dir-outside-repo>]  measure real pictures instead of placeholders   [--jobs 4]  chapters at a time per width
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { WORKSPACE, parseArgs, runMain } from './books.mjs'
import { measurePrintDetails } from './print-detail-checks.mjs'
import { extractPrintLayout, measurePrintLayout } from './print-layout-checks.mjs'
import { extractPrintPages, measurePrintPages } from './print-page-checks.mjs'
import { measureCompareCards } from './compare-card-checks.mjs'
import { measureLegendWords, measureQuestionText, measureRevealedChoices } from './question-text-checks.mjs'
import { MIN_TEXT_CONTRAST, measureTextContrast } from './text-contrast-checks.mjs'
import { extractSentenceTranslations, measureCellText, measureReadingAnswers, measureReadingMode, measureTranslations } from './translation-checks.mjs'
import { extractLineBreaks, extractReadingChecks, measureLanding, measureLineBreaks, measureReadingFlow } from './reading-flow-checks.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = process.env.REPO ? path.resolve(process.env.REPO) : path.resolve(HERE, '..', '..')

function fillCheck(node) {
  const p = node.payload
  const groups = Array.isArray(p.groups) ? p.groups : []
  const items = groups.length > 0 ? groups.flatMap((g) => g.items ?? []) : (p.items ?? [])
  const segmentsOf = (it) => (Array.isArray(it?.lines) ? it.lines.flatMap((l) => l.segments ?? []) : (it?.segments ?? []))
  const questions = items.filter((it) => {
    if (!it || it.isContext === true || it.sourceLabel?.trim() === '보기') return false
    const segs = segmentsOf(it)
    return segs.length === 0 || segs.some((s) => s.kind !== 'text' && s.given !== true)
  })
  return {
    id: node.blockId,
    kind: 'exercise-fill',
    appearance: node.appearance ?? null,
    columns: p.columns ?? null,
    grouped: groups.length > 0,
    promptPlacement: p.promptPlacement ?? null,
    inlinePromptCount: p.promptPlacement === 'inline' ? items.filter((it) => it?.prompt).length : 0,
    targetLabelCount: items.flatMap(segmentsOf).filter((s) => s && s.kind !== 'text' && s.labelPlacement === 'target').length,
    groupMaterials: groups
      .filter((g) => Array.isArray(g.materialBlockIds) && g.materialBlockIds.length > 0)
      .map((g) => ({ groupId: g.groupId, ids: g.materialBlockIds })),
    questionCount: questions.length,
  }
}

export function extractLayoutChecks(doc) {
  const checks = []
  const threeColFrames = new Map()
  const walk = (node) => {
    if (Array.isArray(node)) {
      node.forEach(walk)
      return
    }
    if (!node || typeof node !== 'object') return
    if (node.frame?.frameId && node.frame.column === 3) {
      threeColFrames.set(node.frame.frameId, true)
    }
    if (node.blockId && node.payload && typeof node.kind === 'string') {
      const p = node.payload
      if (node.kind === 'example-box') {
        const lines = Array.isArray(p.lines) ? p.lines : []
        const hasBulletFalse = lines.some((l) => l && l.bullet === false)
        const hasPlainProse =
          (node.appearance === undefined || node.appearance === 'prose') &&
          lines.some(
            (l) =>
              l &&
              l.bullet !== false &&
              !l.speaker &&
              l.role !== 'callout' &&
              l.role !== 'caption' &&
              !/^\s*[→=]/.test(String(l.text ?? '')),
          )
        if (p.columns || p.translationPlacement || p.widthPercent || hasBulletFalse || hasPlainProse) {
          checks.push({
            id: node.blockId,
            kind: 'example-box',
            appearance: node.appearance ?? null,
            columns: p.columns ?? null,
            translationPlacement: p.translationPlacement ?? null,
            widthPercent: p.widthPercent ?? null,
            lines: lines
              .filter((l) => l && l.role !== 'caption')
              .map((l) => ({
                lineId: l.lineId,
                bullet: l.bullet ?? null,
                speaker: Boolean(l.speaker),
                role: l.role ?? null,
                isArrow: /^\s*[→=]/.test(String(l.text ?? '')),
                isNumbered: /^\s*[①-⑳]/.test(String(l.text ?? '')),
              })),
          })
        }
      } else if (
        (p.widthPercent || p.translationPlacement) &&
        ['cue-table', 'illustration', 'labeled-diagram', 'illustration-gallery'].includes(node.kind)
      ) {
        checks.push({
          id: node.blockId,
          kind: node.kind,
          appearance: node.appearance ?? null,
          translationPlacement: p.translationPlacement ?? null,
          widthPercent: p.widthPercent ?? null,
        })
      } else if (node.kind === 'exercise-fill') {
        checks.push(fillCheck(node))
      } else if (node.kind === 'exercise-match') {
        const hidden = (p.rightOptions ?? []).filter((o) => o?.labelHidden === true).map((o) => o.optionId)
        const words = Array.isArray(p.wordBank) ? p.wordBank.length : 0
        if (hidden.length > 0 || words > 0) checks.push({ id: node.blockId, kind: 'exercise-match', hiddenRight: hidden, words })
      }
    }
    for (const v of Object.values(node)) walk(v)
  }
  walk(doc)
  for (const frameId of threeColFrames.keys()) {
    checks.push({ id: frameId, kind: 'frame-3col' })
  }
  return checks
}

function discoverTargets(wsRoot) {
  const out = []
  for (const book of ['beginner', 'intermediate', 'advanced']) {
    const dir = path.join(wsRoot, book)
    if (!fs.existsSync(dir)) continue
    for (const u of fs.readdirSync(dir).sort()) {
      if (!/^unit-\d+$/.test(u)) continue
      if (fs.existsSync(path.join(dir, u, `${u}.document.json`))) {
        out.push(`${book}/${u}`)
      }
    }
  }
  return out
}

/** Real pictures when --art-root is given; without it the lab draws placeholders, which are measured the same way. */
function artFiles(artRoot, wsRoot, book, unit) {
  if (!artRoot) return []
  const finalDir = path.join(artRoot, book, unit, 'final')
  const pictures = fs.existsSync(finalDir)
    ? fs.readdirSync(finalDir).filter((n) => /\.(webp|png|jpe?g)$/i.test(n)).map((n) => path.join(finalDir, n))
    : []
  return [path.join(wsRoot, book, 'art', `${unit}-manifest.yaml`), ...pictures].filter((f) => fs.existsSync(f))
}

async function measureLanguages(page, doc, prefix, { vw, reading }) {
  const parts = []
  for (const lang of ['en', 'vi']) {
    const file = `${prefix}.${lang}.translations.json`
    if (!fs.existsSync(file)) continue
    const button = page.locator('button', { hasText: new RegExp(`^${lang}$`, 'i') }).first()
    await button.click()
    await page.waitForTimeout(150)
    parts.push(await page.evaluate(measureTranslations, { list: extractSentenceTranslations(doc, JSON.parse(fs.readFileSync(file, 'utf8'))), lang }))
    if (vw >= 640) parts.push(await page.evaluate(measureTextContrast, { min: MIN_TEXT_CONTRAST }))
    if (vw < 640 && reading) parts.push(await page.evaluate(measureCellText, { lang }))
    if (vw < 640 && !reading) parts.push(await page.evaluate(measureLegendWords, { lang }))
    if (lang === 'vi' && !reading) {
      const labels = extractPrintPages(doc).filter((x) => x.rule === 'label-translation')
      parts.push(await page.evaluate(measurePrintPages, { list: labels.map((x) => ({ ...x, translated: true })), vw }))
    }
  }
  return parts
}

async function measureWidth(browser, { baseUrl, wsRoot, artRoot, target, width, reading }) {
  const [book, unit] = target.split('/')
  const prefix = path.join(wsRoot, book, unit, unit)
  const doc = JSON.parse(fs.readFileSync(`${prefix}.document.json`, 'utf8'))
  const checks = extractLayoutChecks(doc)
  const pageIds = (doc.pages ?? []).map((p) => p.pageId)

  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
  try {
    await page.goto(`${baseUrl}/dev/ebook-lab`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => !document.getElementById('launch'))
    const files = [`${prefix}.document.json`]
    for (const lang of ['en', 'vi']) {
      const trPath = `${prefix}.${lang}.translations.json`
      if (fs.existsSync(trPath)) files.push(trPath)
    }
    files.push(...artFiles(artRoot, wsRoot, book, unit))
    await page.setInputFiles('#ebook-lab-file-input', files)
    const blockIds = checks.filter((c) => c.kind !== 'frame-3col').map((c) => c.id)
    if (blockIds.length > 0) {
      await page
        .waitForFunction((ids) => ids.every((id) => document.querySelector(`[data-block="${id}"]`)), blockIds, {
          timeout: 45000,
        })
        .catch(() => {})
    }
    await page.waitForFunction(
      (ids) => ids.every((id) => document.querySelector(`[data-page-id="${id}"]`)) && !document.querySelector('[data-page-pending]'),
      pageIds,
      { timeout: 45000 },
    )
    await page.evaluate(async () => {
      await document.fonts.ready
    })
    await page.evaluate(() =>
      Promise.all(
        [...document.querySelectorAll('[data-width-percent] img, .kgiu-item-media-col img')].map((img) => {
          img.loading = 'eager'
          return img.decode().catch(() => {})
        }),
      ),
    )
    await page.waitForTimeout(350)

    if (reading) {
      await page.getByRole('button', { name: /Chế độ đọc/ }).click()
      await page.waitForFunction((ids) => ids.every((id) => document.querySelector(`[data-page-id="${id}"]`)) && !document.querySelector('[data-page-pending]'), pageIds, { timeout: 45000 })
      const parts = [await page.evaluate(measureReadingMode), ...(await measureLanguages(page, doc, prefix, { vw: width, reading }))]
      // Last, because it answers the exercises
      parts.push(await page.evaluate(measureReadingAnswers))
      return { target, width, count: parts.reduce((n, p) => n + p.count, 0), errors: parts.flatMap((p) => p.errors) }
    }

    const errors = await page.evaluate(
      ({ checks: list, vw }) => {
        const rect = (n) => n.getBoundingClientRect()
        const isDesktop = vw >= 640
        const out = []
        for (const x of list) {
          if (x.kind === 'frame-3col') {
            const frameEl = document.querySelector(`[data-frame-id="${x.id}"]`)
            if (!frameEl) {
              out.push(`frame ${x.id} không thấy`)
              continue
            }
            const colEls = [1, 2, 3].map(
              (n) => frameEl.querySelector(`[data-frame-column="${n}"]`) ?? frameEl.querySelector(`[data-cmp-col="${n}"]`),
            )
            if (colEls.some((c) => !c)) {
              out.push(`frame ${x.id} thiếu cột 1-3`)
              continue
            }
            const xs = new Set(colEls.map((c) => Math.round(rect(c).left / 12)))
            if (isDesktop && xs.size < 3) out.push(`frame ${x.id} K52 3 cột: vẽ ${xs.size} cột ở ${vw}px`)
            if (!isDesktop && xs.size > 1) out.push(`frame ${x.id} K52 ở ${vw}px phải 1 cột, đang vẽ ${xs.size}`)
            continue
          }

          const e = document.querySelector(`[data-block="${x.id}"]`)
          if (!e) {
            out.push(`${x.id} không thấy khối`)
            continue
          }

          if (x.kind === 'example-box') {
            const formula = e.querySelector('[data-kgiu-example="formula"]')
            if (formula && e.closest('[data-frame-kind="note"]') && parseFloat(getComputedStyle(formula).borderTopWidth) === 0) {
              out.push(`${x.id} K49 khung công thức không có viền`)
            }
            const ls = [...e.querySelectorAll('.eb-example-line')]
            if (x.columns) {
              const xs = new Set(ls.map((l) => Math.round(rect(l).left / 8)))
              if (isDesktop) {
                const want = Math.min(x.columns, ls.length)
                if (xs.size < want) out.push(`${x.id} columns=${x.columns}: vẽ ${xs.size} cột ở ${vw}px`)
              } else if (xs.size > 1) {
                out.push(`${x.id} columns=${x.columns}: ở ${vw}px phải 1 cột, đang vẽ ${xs.size}`)
              }
            }
            if (isDesktop && x.translationPlacement) {
              const modes = ls
                .map((l) => {
                  const s = l.querySelector('[data-slot="source-text"]')
                  const t = l.querySelector('.eb-example-line-translation')
                  if (!s || !t || !t.textContent.trim()) return null
                  const sr = rect(s)
                  const tr = rect(t)
                  if (tr.height === 0 || tr.width === 0) return null
                  if (tr.top < sr.bottom - 4) return tr.left >= sr.left + 40 ? 'beside' : '?'
                  // A translation too long for the rest of the line takes the next one
                  return sr.right + tr.width + 8 > rect(l).right ? x.translationPlacement : 'below'
                })
                .filter(Boolean)
              const bad = modes.filter((m) => m !== x.translationPlacement).length
              if (bad > 0) out.push(`${x.id} ${x.translationPlacement}: ${bad}/${modes.length} dòng vẽ ngược`)
            }
            if (isDesktop && Array.isArray(x.lines) && ls.length === x.lines.length) {
              const isProse = x.appearance === null || x.appearance === 'prose'
              for (let i = 0; i < x.lines.length; i += 1) {
                const meta = x.lines[i]
                const el = ls[i]
                const src = el.querySelector('.eb-example-line-source [data-slot="source-text"]')
                if (!src) continue
                const tr = el.querySelector('.eb-example-line-translation')
                if (isProse && tr && !meta.speaker && !meta.isArrow && rect(tr).height > 0 && rect(tr).top >= rect(src).bottom - 4) {
                  const textLeft = (n) => rect(n).left + parseFloat(getComputedStyle(n).paddingLeft)
                  const off = textLeft(tr) - textLeft(src)
                  if (Math.abs(off) > 1) out.push(`${x.id} K53 line ${meta.lineId}: dòng dịch lệch chữ Hàn ${off.toFixed(1)}px`)
                }
                const beforeContent = getComputedStyle(src, '::before').content
                const hasBullet = beforeContent !== 'none' && beforeContent !== '' && beforeContent !== '""'
                if (meta.bullet === false && hasBullet) {
                  out.push(`${x.id} K53 line ${meta.lineId} bullet=false nhưng vẫn vẽ dấu "${beforeContent}"`)
                } else if (isProse && meta.bullet !== false && !meta.speaker && !meta.isArrow && !meta.isNumbered && meta.role !== 'callout' && meta.role !== 'caption' && !hasBullet) {
                  out.push(`${x.id} K53 line ${meta.lineId} không khai bullet=false nhưng mất dấu "•"`)
                }
              }
            }
          }

          if (x.kind === 'exercise-fill') {
            const rowsIn = (el) =>
              [...el.querySelectorAll('.eb-f-item, [data-kgiu-item-box], [data-numbered-row], [data-no-num]')].filter(
                (r) =>
                  !r.closest('[data-given-item], [data-bogi-item], [data-fill-context]') &&
                  !r.parentElement.closest('.eb-f-item, [data-kgiu-item-box]') &&
                  rect(r).width > 0,
              )
            const rows = rowsIn(e)
            // Không đo được gì thì là phép đo hỏng, không phải là đạt.
            if (x.questionCount > 0 && rows.length === 0) out.push(`${x.id} có ${x.questionCount} câu nhưng không đo được hàng nào`)
            const columnAppearance = x.appearance === 'columns-2' || x.appearance === 'columns-3'
            if (!x.grouped && rows.length >= 2 && (x.columns || !columnAppearance)) {
              const xs = new Set(rows.map((r) => Math.round(rect(r).left / 12)))
              const want = isDesktop && x.columns ? Math.min(x.columns, rows.length) : 1
              if (xs.size !== want) out.push(`${x.id} K51 columns=${x.columns ?? 'không khai'}: vẽ ${xs.size} cột, cần ${want} ở ${vw}px`)
            }
            const bodies = new Map()
            for (const r of rows) {
              const num = r.querySelector('.kgiu-item-num')
              const body = r.children[1]
              if (!num || !body || !r.children[0].contains(num) || num.textContent.trim().length > 3) continue
              const key = Math.round(rect(r).left)
              bodies.set(key, [...(bodies.get(key) ?? []), rect(body).left])
            }
            for (const lefts of bodies.values()) {
              const spread = Math.max(...lefts) - Math.min(...lefts)
              if (spread > 1) out.push(`${x.id} thân các câu lệch nhau ${spread.toFixed(1)}px ở ${vw}px`)
            }
            if (x.questionCount === 0 && e.querySelector('[data-exercise-footer] button')) {
              out.push(`${x.id} K50 chỉ có câu mẫu nhưng vẫn có nút ở chân bài`)
            }
            for (const gm of x.groupMaterials) {
              const grpEl = e.querySelector(`[data-item-group="${gm.groupId}"]`)
              if (!grpEl) {
                out.push(`${x.id} K54 thiếu nhóm ${gm.groupId}`)
                continue
              }
              const firstRow = rowsIn(grpEl)[0]
              for (const mid of gm.ids) {
                const count = document.querySelectorAll(`[data-block="${mid}"]`).length
                if (count !== 1) out.push(`${x.id} K54 tư liệu ${mid} vẽ ${count} lần`)
                const matEl = grpEl.querySelector(`[data-group-materials="${gm.groupId}"] [data-block="${mid}"]`)
                if (!matEl) out.push(`${x.id} K54 tư liệu ${mid} không nằm trong nhóm ${gm.groupId}`)
                else if (!firstRow) out.push(`${x.id} K54 nhóm ${gm.groupId} không đo được câu nào`)
                else if (rect(matEl).bottom > rect(firstRow).top + 2) out.push(`${x.id} K54 tư liệu ${mid} không nằm trên câu đầu của nhóm`)
              }
            }
            if (x.promptPlacement === 'inline') {
              const leads = [...e.querySelectorAll('[data-inline-item-prompt]')]
              if (leads.length !== x.inlinePromptCount) out.push(`${x.id} K55 cần ${x.inlinePromptCount} từ gợi ý trong dòng, vẽ ${leads.length}`)
              const pairs = leads.map((l) => [l, l.closest('.eb-f-item')?.querySelector('input, textarea, .eb-given-answer')])
              if (pairs.some(([, blank]) => !blank)) out.push(`${x.id} K55 có dòng không tìm thấy ô trống`)
              const found = pairs.filter(([, blank]) => blank)
              const lefts = found.map(([, blank]) => rect(blank).left)
              const spread = Math.max(...lefts) - Math.min(...lefts)
              if (spread > 2) out.push(`${x.id} K55 ô trống không thẳng cột (lệch ${spread.toFixed(1)}px) ở ${vw}px`)
              for (const [lead, blank] of found) {
                const ok = isDesktop ? rect(lead).right <= rect(blank).left + 1 : rect(lead).bottom <= rect(blank).bottom && rect(blank).top > rect(lead).top
                if (!ok) out.push(`${x.id} K55 từ gợi ý "${lead.textContent.trim().slice(0, 12)}" không đứng ${isDesktop ? 'trước' : 'trên'} ô trống`)
              }
            }
            if (x.targetLabelCount > 0) {
              const markers = [...e.querySelectorAll('[data-segment-label="target"]')]
              if (markers.length !== x.targetLabelCount) out.push(`${x.id} K56 cần ${x.targetLabelCount} nhãn, vẽ ${markers.length}`)
              for (const m of markers) {
                const next = m.nextElementSibling
                const nr = next?.getClientRects()[0]
                const mr = rect(m)
                if (!nr || Math.abs(nr.left - mr.right) > 4 || nr.top >= mr.bottom || nr.bottom <= mr.top) {
                  out.push(`${x.id} K56 nhãn ${m.textContent.trim()} không liền trước đoạn gạch chân`)
                }
              }
            }
          }

          if (x.kind === 'exercise-match') {
            const right = e.querySelector('[data-match-right]')
            if (!right) out.push(`${x.id} không đo được cột phải của bài nối`)
            for (const id of x.hiddenRight) {
              const box = e.querySelector(`[data-match-right="${id}"] .sr-only`)
              if (!box || rect(box).width > 1.5) out.push(`${x.id} nhãn ẩn ${id} vẫn hiện ở cột phải`)
            }
            if (x.words > 0 && right) {
              const bank = e.querySelector('[data-word-bank]')
              if (!bank) out.push(`${x.id} thiếu hộp từ`)
              else {
                if (bank.querySelectorAll('[data-word]').length !== x.words) out.push(`${x.id} hộp từ không đủ ${x.words} từ`)
                const prompt = e.querySelector('.kgiu-ex-prompt')
                if (rect(bank).bottom > rect(right).top + 1) out.push(`${x.id} hộp từ không nằm trên bảng nối`)
                if (prompt && rect(prompt).bottom > rect(bank).top + 1) out.push(`${x.id} hộp từ không nằm dưới đề`)
              }
            }
          }

          // A picture printed beside the next block or inside a passage is measured by print-page-checks
          if (x.widthPercent && x.widthPercent < 100 && !e.closest('[data-kgiu-page-group^="beside"], [data-picture-flow]')) {
            // Measure what the reader sees, never the wrapper: the wrapper is right even when the picture inside is capped.
            // Below 640px the field asks for the full width.
            const isPicture = x.kind === 'illustration' || x.kind === 'labeled-diagram'
            const seen = isPicture
              ? [...e.querySelectorAll('img[data-media-slot], [role="img"][data-media-slot]')].slice(0, 1)
              : x.kind === 'illustration-gallery'
                ? [...e.querySelectorAll('.kgiu-seq-4, .kgiu-comic, .kgiu-timeline, figure')]
                : [e]
            const ps = e.parentElement ? getComputedStyle(e.parentElement) : null
            const pw = ps ? rect(e.parentElement).width - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight) : 0
            if (seen.length === 0 || pw <= 0) out.push(`${x.id} width=${x.widthPercent}: không đo được tranh`)
            else {
              const boxes = seen.map(rect)
              const got = ((Math.max(...boxes.map((b) => b.right)) - Math.min(...boxes.map((b) => b.left))) / pw) * 100
              const want = isDesktop ? x.widthPercent : 100
              // A zoomable picture is wider than its scroll box on a phone
              const off = isDesktop ? Math.abs(got - want) > 3 : isPicture && got < 97
              if (off) {
                out.push(`${x.id} width=${x.widthPercent}: ${isPicture ? 'tranh' : 'khối'} vẽ ${Math.round(got)}% ở ${vw}px, cần ${want}%`)
              }
            }
          }
        }
        return out
      },
      { checks, vw: width },
    )
    const details = await page.evaluate(measurePrintDetails, width)
    const parts = [
      details,
      await page.evaluate(measureReadingFlow, { ...extractReadingChecks(doc), vw: width }),
      await page.evaluate(measurePrintLayout, { list: extractPrintLayout(doc), vw: width }),
      await page.evaluate(measurePrintPages, { list: extractPrintPages(doc), vw: width }),
      await page.evaluate(measureCompareCards),
      await page.evaluate(measureQuestionText, { vw: width }),
      await page.evaluate(measureLanding),
      await page.evaluate(measureLineBreaks, extractLineBreaks(doc)),
      ...(await measureLanguages(page, doc, prefix, { vw: width, reading })),
    ]
    // Last, because it answers the exercises
    if (width < 640) parts.push(await page.evaluate(measureRevealedChoices))
    return { target, width, count: checks.length + parts.reduce((n, p) => n + p.count, 0), errors: [...errors, ...parts.flatMap((p) => p.errors)] }
  } finally {
    await page.close()
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const wsRoot = args.workspace || WORKSPACE
  if (!wsRoot) throw new Error('No workspace. Pass --workspace <dir> or set EBOOK_WORKSPACE=<dir> (outside git, EB8).')
  const artRoot = args['art-root'] ? path.resolve(String(args['art-root'])) : null
  const port = process.env.PORT || '4191'
  const baseUrl = (args['base-url'] || `http://127.0.0.1:${port}`).replace(/\/$/, '')
  const widths = (args.widths || '1440,360')
    .split(',')
    .map((s) => Number.parseInt(s.trim(), 10))
    .filter((n) => Number.isFinite(n) && n > 0)
  const targets = args.targets
    ? args.targets.split(',').map((s) => s.trim()).filter(Boolean)
    : discoverTargets(wsRoot)

  if (targets.length === 0) {
    console.error(`No unit-* chapters found under ${wsRoot}. Pass --targets, or point --workspace or EBOOK_WORKSPACE at the chapters.`)
    process.exit(1)
  }

  const req = createRequire(path.join(REPO, 'apps', 'web', 'package.json'))
  const { chromium } = req('@playwright/test')
  const browser = await chromium.launch()
  let totalErrors = 0
  try {
    for (const width of widths) {
      const queue = [...targets]
      const results = []
      const worker = async () => {
        while (queue.length > 0) {
          const target = queue.shift()
          try {
            results.push(await measureWidth(browser, { baseUrl, wsRoot, artRoot, target, width, reading: args.mode === 'reading' }))
          } catch (err) {
            results.push({ target, width, count: 0, errors: [`ERROR ${String(err?.message ?? err).slice(0, 200)}`] })
          }
        }
      }
      await Promise.all(Array.from({ length: Number(args.jobs) || 4 }, worker))
      results.sort((a, b) => a.target.localeCompare(b.target))
      for (const r of results) {
        totalErrors += r.errors.length
        const detail = r.errors.map((s) => `\n   ${s}`).join('')
        console.log(`[layout-fields ${width}px${args.mode === 'reading' ? ' đọc' : ''}] ${r.target}: ${r.count} khối kiểm, ${r.errors.length} sai${detail}`)
      }
    }
    console.log(`Tổng sai: ${totalErrors}`)
    if (totalErrors > 0) process.exit(1)
  } finally {
    await browser.close()
  }
}

const isEntry = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isEntry) runMain(main)
