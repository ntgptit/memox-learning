// check-layout-fields.mjs — Measure on production build that every declared layout field
// (K42 translationPlacement, K43 widthPercent, K49 example-box columns, K51 exercise-fill columns,
//  K52 3-column frames, K53 lines[].bullet) renders as specified at 1440 px and collapses properly at 360 px.
// Usage:
//   node tools/ebook-pipeline/check-layout-fields.mjs [--targets beginner/unit-02,...]
//     [--base-url http://127.0.0.1:4191] [--workspace D:/Work/kgiu-ebook/ws] [--widths 1440,360]
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { WORKSPACE, parseArgs, runMain } from './books.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = process.env.REPO ? path.resolve(process.env.REPO) : path.resolve(HERE, '..', '..')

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
          (node.appearance === undefined || node.appearance === 'prose' || node.appearance === 'columns-2') &&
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
        const hasGroupMaterials = Array.isArray(p.groups) && p.groups.some((g) => Array.isArray(g.materialBlockIds) && g.materialBlockIds.length > 0)
        const allItems = Array.isArray(p.groups) ? p.groups.flatMap((g) => g.items ?? []) : (p.items ?? [])
        const targetLabelCount = allItems.reduce((acc, it) => {
          const segs = Array.isArray(it?.lines) ? it.lines.flatMap((l) => l.segments ?? []) : (it?.segments ?? [])
          return acc + segs.filter((s) => s && s.kind !== 'text' && s.labelPlacement === 'target').length
        }, 0)
        if (p.columns || node.appearance === 'example-first' || hasGroupMaterials || p.promptPlacement === 'inline' || targetLabelCount > 0) {
          const items = Array.isArray(p.items) ? p.items : []
          const questionIds = items
            .filter((it) => {
              if (!it || it.isContext === true) return false
              if (it.sourceLabel?.trim() === '보기') return false
              const segs = Array.isArray(it.lines)
                ? it.lines.flatMap((l) => l.segments ?? [])
                : (it.segments ?? [])
              if (segs.length === 0) return true
              return segs.some((s) => s.kind !== 'text' && s.given !== true)
            })
            .map((it) => it.itemId)
          checks.push({
            id: node.blockId,
            kind: 'exercise-fill',
            appearance: node.appearance ?? null,
            columns: p.columns ?? null,
            promptPlacement: p.promptPlacement ?? null,
            targetLabelCount,
            groupMaterials: Array.isArray(p.groups)
              ? p.groups
                  .filter((g) => Array.isArray(g.materialBlockIds) && g.materialBlockIds.length > 0)
                  .map((g) => ({ groupId: g.groupId, ids: g.materialBlockIds }))
              : [],
            questionCount: questionIds.length,
          })
        }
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

async function measureWidth(browser, baseUrl, wsRoot, target, width) {
  const [book, unit] = target.split('/')
  const prefix = path.join(wsRoot, book, unit, unit)
  const doc = JSON.parse(fs.readFileSync(`${prefix}.document.json`, 'utf8'))
  const checks = extractLayoutChecks(doc)
  if (checks.length === 0) return { target, width, count: 0, errors: [] }

  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' })
  try {
    await page.goto(`${baseUrl}/dev/ebook-lab`, { waitUntil: 'networkidle' })
    await page.waitForFunction(() => !document.getElementById('launch'))
    const files = [`${prefix}.document.json`]
    for (const lang of ['en', 'vi']) {
      const trPath = `${prefix}.${lang}.translations.json`
      if (fs.existsSync(trPath)) files.push(trPath)
    }
    await page.setInputFiles('#ebook-lab-file-input', files)
    const blockIds = checks.filter((c) => c.kind !== 'frame-3col').map((c) => c.id)
    if (blockIds.length > 0) {
      await page
        .waitForFunction((ids) => ids.every((id) => document.querySelector(`[data-block="${id}"]`)), blockIds, {
          timeout: 45000,
        })
        .catch(() => {})
    }
    await page.waitForTimeout(350)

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
                  return tr.top >= sr.bottom - 4 ? 'below' : tr.left >= sr.left + 40 ? 'beside' : '?'
                })
                .filter(Boolean)
              const bad = modes.filter((m) => m !== x.translationPlacement).length
              if (bad > 0) out.push(`${x.id} ${x.translationPlacement}: ${bad}/${modes.length} dòng vẽ ngược`)
            }
            if (isDesktop && Array.isArray(x.lines) && ls.length === x.lines.length) {
              const isProse = x.appearance === null || x.appearance === 'prose' || x.appearance === 'columns-2'
              for (let i = 0; i < x.lines.length; i += 1) {
                const meta = x.lines[i]
                const el = ls[i]
                const src = el.querySelector('.eb-example-line-source [data-slot="source-text"]')
                if (!src) continue
                const beforeContent = getComputedStyle(src, '::before').content
                const hasBullet = beforeContent !== 'none' && beforeContent !== '' && beforeContent !== '""'
                if (meta.bullet === false && hasBullet) {
                  out.push(`${x.id} K53 line ${meta.lineId} bullet=false nhưng vẫn vẽ dấu "${beforeContent}"`)
                } else if (isProse && meta.bullet !== false && !meta.speaker && !meta.isArrow && meta.role !== 'callout' && meta.role !== 'caption' && !hasBullet) {
                  out.push(`${x.id} K53 line ${meta.lineId} không khai bullet=false nhưng mất dấu "•"`)
                }
              }
            }
          }

          if (x.kind === 'exercise-fill') {
            const rows = [...e.querySelectorAll('[data-fill-item]')]
            const questionRows = rows.filter(
              (r) => r.getAttribute('data-given') !== 'true' && r.getAttribute('data-context') !== 'true',
            )
            if (questionRows.length >= 2) {
              const xs = new Set(questionRows.map((r) => Math.round(rect(r).left / 12)))
              if (x.columns) {
                if (isDesktop) {
                  const want = Math.min(x.columns, questionRows.length)
                  if (xs.size < want) out.push(`${x.id} K51 fill columns=${x.columns}: vẽ ${xs.size} cột ở ${vw}px`)
                } else if (xs.size > 1) {
                  out.push(`${x.id} K51 fill columns=${x.columns}: ở ${vw}px phải 1 cột, đang vẽ ${xs.size}`)
                }
              } else if (x.appearance === 'example-first' && isDesktop && xs.size > 1) {
                out.push(`${x.id} K51 example-first không khai columns nhưng vẽ ${xs.size} cột ở ${vw}px`)
              }
            }
            if (Array.isArray(x.groupMaterials) && x.groupMaterials.length > 0) {
              for (const gm of x.groupMaterials) {
                const grpEl = e.querySelector(`[data-item-group="${gm.groupId}"]`)
                if (!grpEl) {
                  out.push(`${x.id} K54 thiếu nhóm ${gm.groupId}`)
                  continue
                }
                for (const mid of gm.ids) {
                  const allMatches = document.querySelectorAll(`[data-block="${mid}"]`)
                  if (allMatches.length !== 1) out.push(`${x.id} K54 tư liệu ${mid} vẽ ${allMatches.length} lần`)
                  const matEl = grpEl.querySelector(`[data-group-materials="${gm.groupId}"] [data-block="${mid}"]`)
                  if (!matEl) out.push(`${x.id} K54 tư liệu ${mid} không nằm trong nhóm ${gm.groupId}`)
                }
              }
            }
            if (x.promptPlacement === 'inline') {
              const leads = [...e.querySelectorAll('[data-inline-item-prompt]')]
              if (leads.length >= 2) {
                const blanks = [...e.querySelectorAll('[data-fill-item] input, [data-fill-item] .eb-given-answer')]
                if (isDesktop && blanks.length >= 2) {
                  const bx = new Set(blanks.map((b) => Math.round(rect(b).left / 8)))
                  if (bx.size > 1) out.push(`${x.id} K55 inline prompt: ô trống không thẳng cột (${bx.size} mức trái) ở ${vw}px`)
                }
              }
            }
            if (x.targetLabelCount > 0) {
              const markers = [...e.querySelectorAll('[data-target-label-marker]')]
              if (markers.length !== x.targetLabelCount) {
                out.push(`${x.id} K56 target labels: cần ${x.targetLabelCount}, vẽ ${markers.length}`)
              }
            }
          }

          if (isDesktop && x.widthPercent && x.widthPercent < 100) {
            const par = e.parentElement
            if (par) {
              const ps = getComputedStyle(par)
              const pw = rect(par).width - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight)
              if (pw > 0) {
                const got = (rect(e).width / pw) * 100
                if (Math.abs(got - x.widthPercent) > 6) {
                  out.push(`${x.id} width=${x.widthPercent}: vẽ ${Math.round(got)}%`)
                }
              }
            }
          }
        }
        return out
      },
      { checks, vw: width },
    )
    return { target, width, count: checks.length, errors }
  } finally {
    await page.close()
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const wsRoot = args.workspace || WORKSPACE || 'D:/Work/kgiu-ebook/ws'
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
    console.error(`No unit-* chapters found under ${wsRoot}. Pass --targets or set EBOOK_WORKSPACE.`)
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
            results.push(await measureWidth(browser, baseUrl, wsRoot, target, width))
          } catch (err) {
            results.push({ target, width, count: 0, errors: [`ERROR ${String(err?.message ?? err).slice(0, 200)}`] })
          }
        }
      }
      await Promise.all(Array.from({ length: 4 }, worker))
      results.sort((a, b) => a.target.localeCompare(b.target))
      for (const r of results) {
        totalErrors += r.errors.length
        const detail = r.errors.map((s) => `\n   ${s}`).join('')
        console.log(`[layout-fields ${width}px] ${r.target}: ${r.count} khối kiểm, ${r.errors.length} sai${detail}`)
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
