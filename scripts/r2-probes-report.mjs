#!/usr/bin/env node
// The distribution of the three probes of the M24 home review round 2 (R2-0): fold-budget (P6), row-misalign (P7), ragged-actions (P8). Reads the JSONL
// a verify-screen run writes with VERIFY_R2_LOG=<file> (one line a measure; a later carousel slide repeats the first, so a measure counts once per route,
// state and place), and writes a markdown report: per phone height and text size, a histogram of each probe and every place over its rule.
//   node scripts/r2-probes-report.mjs --out docs/process/m24-home-review/r2/probes.md [--commit <sha>] <file.jsonl>...
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { FOLD_BUDGET_MIN, FOLD_BUDGET_MODE } from './verify-screen-fold-budget.mjs'
import { RAGGED_ACTIONS_MODE } from './verify-screen-ragged-actions.mjs'
import { ROW_MISALIGN_MAX, ROW_MISALIGN_MODES } from './verify-screen-row-misalign.mjs'

const FOLD_BUCKETS = [-Infinity, -300, -200, -100, 0, FOLD_BUDGET_MIN, 96, 160]
const MISALIGN_BUCKETS = [1, ROW_MISALIGN_MAX + 1, 9, 17, 33]

/** Measures counted into buckets by lower bound; the last bucket is open. Pure. */
export function buckets(values, lows) {
  return lows.map((low, index) => {
    const high = lows[index + 1] ?? null
    return { low, high, count: values.filter((value) => value >= low && (high === null || value < high)).length }
  })
}

const unique = (entries) => {
  const seen = new Set()
  return entries.filter((entry) => {
    const key = JSON.stringify(entry)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** Per phone height and text size: { height, textSize, fold, misalign, ragged }, each { measured, histogram | patterns, over, exempt? }. Pure. */
export function summarize(raw) {
  const entries = unique(raw)
  const combos = [...new Set(entries.map((entry) => `${entry.height}|${entry.textSize}`))].sort()
  return combos.map((combo) => {
    const [height, textSize] = combo.split('|')
    const of = (probe) => entries.filter((entry) => entry.probe === probe && `${entry.height}|${entry.textSize}` === combo)
    const folds = of('fold-budget')
    const misaligned = of('row-misalign')
    const wrapped = of('ragged-actions')
    const patterns = new Map()
    for (const entry of wrapped) {
      const key = `${entry.rows.join(' + ')}|${entry.reason ?? 'even'}`
      patterns.set(key, (patterns.get(key) ?? 0) + 1)
    }
    return {
      height: Number(height),
      textSize,
      fold: {
        measured: folds.length,
        histogram: buckets(folds.map((entry) => entry.gap), FOLD_BUCKETS),
        over: folds.filter((entry) => entry.followed && entry.gap < FOLD_BUDGET_MIN).sort((a, b) => a.gap - b.gap),
        exempt: folds.filter((entry) => !entry.followed && entry.gap < FOLD_BUDGET_MIN),
      },
      misalign: {
        measured: misaligned.length,
        histogram: buckets(misaligned.map((entry) => entry.delta), MISALIGN_BUCKETS),
        over: misaligned.filter((entry) => entry.delta > ROW_MISALIGN_MAX).sort((a, b) => b.delta - a.delta),
      },
      ragged: {
        measured: wrapped.length,
        patterns: [...patterns].map(([key, count]) => ({ rows: key.split('|')[0], reason: key.split('|')[1], count })).sort((a, b) => b.count - a.count),
        over: wrapped.filter((entry) => entry.reason !== null && entry.reason !== undefined),
      },
    }
  })
}

const range = ({ low, high }) => `${low === -Infinity ? '< ' + high : high === null ? '≥ ' + low : `${low} … ${high - 1}`}`
/** The route, with the seed and fixture of its run when it has them (one route is measured in several variants). */
const where = (entry) => `${entry.route}${entry.run ? ` (${entry.run})` : ''}`
const cell = (text) => String(text).replace(/\|/g, '\\|')
const sizeName = (size) => ({ sm: 'Nhỏ (sm)', lg: 'Lớn (lg)' }[size] ?? 'thường (md)')

const modeName = (mode) => (mode === 'block' ? 'chặn' : 'cảnh báo')

/** The mode each probe runs in now, read from the probes (a report never says "warning" for a probe that already blocks). */
export function modeLine({ fold = FOLD_BUDGET_MODE, misalign = ROW_MISALIGN_MODES, ragged = RAGGED_ACTIONS_MODE } = {}) {
  return `Chế độ: fold-budget ${modeName(fold)}; row-misalign ${modeName(misalign.md)} ở bề rộng điện thoại và cỡ thường, ${modeName(misalign.lg)} ở Lớn, ${modeName(misalign.tablet)} trên 600 và dưới 1280, ${modeName(misalign.desktop)} từ 1280 ở cỡ thường; ragged-actions ${modeName(ragged)}.`
}

/** The report as markdown. Pure. */
export function toMarkdown(summary, { commit = '' } = {}) {
  const lines = [
    '# R2-0: phân bố số đo của ba probe (P6, P7, P8)',
    '',
    `Lượt quét toàn site (\`ui_inventory routes --site all --format lines\`), bề rộng 360, chế độ sáng${commit ? `, build của ${commit}` : ''}. Sinh bằng \`node scripts/r2-probes-report.mjs\` từ log \`VERIFY_R2_LOG\`; không sửa tay.`,
    `Một số đo được tính một lần cho mỗi route, state và chỗ (slide sau của carousel lặp lại số của slide đầu). Ngưỡng là của README vòng 2, chưa đổi. ${modeLine()}`,
    '',
  ]
  lines.push(`## P6 fold-budget`, '', `Khoảng từ đáy \`[data-part="band"]\` tới mép trên thanh tab ở màn đầu (px; âm là dải lấn dưới thanh tab). Luật: ≥ ${FOLD_BUDGET_MIN} px ở 360×640, cỡ chữ thường; miễn khi sau dải không có khối nào; ở cỡ Lớn chỉ báo. Chỉ màn có cả dải và thanh tab được đo.`, '')
  for (const combo of summary) {
    lines.push(`### 360×${combo.height}, cỡ chữ ${sizeName(combo.textSize)}: ${combo.fold.measured} số đo`, '', '| Khoảng (px) | Số chỗ |', '|---|---|')
    for (const bucket of combo.fold.histogram) lines.push(`| ${range(bucket)} | ${bucket.count} |`)
    lines.push('', `Dưới ${FOLD_BUDGET_MIN} px, có khối sau dải (${combo.fold.over.length})${combo.height === 640 ? '' : ' — chỉ để so, luật đo ở 640'}:`, '', '| Route | State | data-part | Khoảng (px) | Đáy dải | Mép thanh tab |', '|---|---|---|---|---|---|')
    for (const entry of combo.fold.over) lines.push(`| ${cell(where(entry))} | ${entry.state || '-'} | ${entry.part} | ${entry.gap} | ${entry.bandBottom} | ${Math.round(entry.tabTop)} |`)
    if (combo.fold.exempt.length > 0) lines.push('', `Miễn (không có khối sau dải): ${combo.fold.exempt.map((entry) => `${entry.route} (${entry.gap})`).join(', ')}.`)
    lines.push('')
  }
  lines.push('## P7 row-misalign', '', `Trong một hàng gồm các mục cùng \`data-slot\`, độ lệch (px) của phần thứ k tính từ đỉnh mục. Ghi từ 1 px; luật: lệch > ${ROW_MISALIGN_MAX} px thì báo.`, '')
  for (const combo of summary) {
    lines.push(`### 360×${combo.height}, cỡ chữ ${sizeName(combo.textSize)}: ${combo.misalign.measured} số đo`, '', '| Lệch (px) | Số chỗ |', '|---|---|')
    for (const bucket of combo.misalign.histogram) lines.push(`| ${range(bucket)} | ${bucket.count} |`)
    lines.push('', `Lệch > ${ROW_MISALIGN_MAX} px (${combo.misalign.over.length}):`, '', '| Route | State | data-slot | data-part | Phần | Lệch (px) | Chữ (thấp nhất / cao nhất) |', '|---|---|---|---|---|---|---|')
    for (const entry of combo.misalign.over) lines.push(`| ${cell(where(entry))} | ${entry.state || '-'} | ${entry.slot} | ${cell(entry.part || '-')} | ${entry.index + 1} | ${entry.delta} | ${cell(entry.texts.join(' / '))} |`)
    lines.push('')
  }
  lines.push('## P8 ragged-actions', '', 'Nhóm flex-wrap có 2–5 nút hoặc link hành động (không tính chip, bộ lọc) xuống từ hai hàng. Báo: hàng không đều (hàng cuối ít hơn), hoặc xếp chồng mà có nút không rộng hết hàng.', '')
  for (const combo of summary) {
    lines.push(`### 360×${combo.height}, cỡ chữ ${sizeName(combo.textSize)}: ${combo.ragged.measured} nhóm xuống hàng`, '', '| Hàng | Kết luận | Số nhóm |', '|---|---|---|')
    for (const pattern of combo.ragged.patterns) lines.push(`| ${pattern.rows} | ${pattern.reason} | ${pattern.count} |`)
    lines.push('', `Báo (${combo.ragged.over.length}):`, '', '| Route | State | data-part | Hàng | Lý do | Nút |', '|---|---|---|---|---|---|')
    for (const entry of combo.ragged.over) lines.push(`| ${cell(where(entry))} | ${entry.state || '-'} | ${cell(entry.part || '-')} | ${entry.rows.join(' + ')} | ${entry.reason} | ${cell(entry.labels.join(', '))} |`)
    lines.push('')
  }
  return lines.join('\n')
}

function main(argv) {
  const outAt = argv.indexOf('--out')
  const commitAt = argv.indexOf('--commit')
  const skip = new Set([outAt, outAt + 1, commitAt, commitAt + 1].filter((index) => index >= 0))
  const files = argv.filter((_, index) => !skip.has(index))
  if (outAt === -1 || files.length === 0) {
    console.error('usage: node scripts/r2-probes-report.mjs --out <file.md> [--commit <sha>] <file.jsonl>...')
    return 2
  }
  const entries = files.flatMap((file) => readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)))
  writeFileSync(argv[outAt + 1], `${toMarkdown(summarize(entries), { commit: commitAt === -1 ? '' : argv[commitAt + 1] })}\n`)
  console.log(`wrote ${argv[outAt + 1]} from ${entries.length} measure(s)`)
  return 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)))
