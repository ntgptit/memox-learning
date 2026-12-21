import assert from 'node:assert/strict'
import { test } from 'node:test'

import { buckets, modeLine, summarize, toMarkdown } from './r2-probes-report.mjs'

const where = { route: '/study', width: 360, height: 640, mode: 'light', state: 'data', textSize: 'md' }
const fold = (gap, over = {}) => ({ probe: 'fold-budget', ...where, part: 'band', bandBottom: 576 - gap, tabTop: 576, gap, followed: true, ...over })
const misalign = (delta, over = {}) => ({ probe: 'row-misalign', ...where, slot: 'deck-cover-caption', part: 'sec/g5', index: 1, items: 3, delta, texts: ['a', 'b'], ...over })
const ragged = (rows, reason, over = {}) => ({ probe: 'ragged-actions', ...where, part: 'sec-2/g2/cl', rows, stackedNarrow: 0, labels: ['Tìm thẻ', 'Nhập thẻ', 'Tạo bộ'], reason, ...over })

test('counts measures into buckets by their lower bound', () => {
  assert.deepEqual(buckets([-300, -150, -20, 10, 60], [-Infinity, -200, -100, 0, 48]), [
    { low: -Infinity, high: -200, count: 1 },
    { low: -200, high: -100, count: 1 },
    { low: -100, high: 0, count: 1 },
    { low: 0, high: 48, count: 1 },
    { low: 48, high: null, count: 1 },
  ])
})

test('summarizes each probe per phone height and text size, once per route, state and place (a later slide repeats the first)', () => {
  const summary = summarize([fold(-133), fold(-133), fold(60, { route: '/stats' }), fold(-20, { route: '/join/x', followed: false }), misalign(20), misalign(20), misalign(2), ragged([2, 1], 'short last line'), ragged([1, 1], null)])
  const combo = summary.find((entry) => entry.height === 640 && entry.textSize === 'md')
  assert.equal(combo.fold.measured, 3)
  assert.deepEqual(combo.fold.over.map((entry) => [entry.route, entry.gap]), [['/study', -133]])
  assert.deepEqual(combo.fold.exempt.map((entry) => entry.route), ['/join/x'])
  assert.equal(combo.misalign.measured, 2)
  assert.deepEqual(combo.misalign.over.map((entry) => entry.delta), [20])
  assert.equal(combo.ragged.measured, 2)
  assert.deepEqual(combo.ragged.over.map((entry) => entry.reason), ['short last line'])
})

test('writes one markdown section per probe with its histogram and every place over the rule', () => {
  const text = toMarkdown(summarize([fold(-133), misalign(20), ragged([2, 1], 'short last line')]), { commit: 'abc1234' })
  assert.match(text, /^# R2-0: phân bố số đo của ba probe/m)
  assert.match(text, /## P6 fold-budget/)
  assert.match(text, /\| \/study \| data \| band \| -133 \|/)
  assert.match(text, /## P7 row-misalign/)
  assert.match(text, /\| \/study \| data \| deck-cover-caption \| sec\/g5 \| 2 \| 20 \|/)
  assert.match(text, /## P8 ragged-actions/)
  assert.match(text, /\| \/study \| data \| sec-2\/g2\/cl \| 2 \+ 1 \| short last line \|/)
})

test('names the seed and fixture of a route measured in several variants', () => {
  const text = toMarkdown(summarize([fold(-189, { run: 'seed library+session' }), fold(-133, { run: 'seed library' })]))
  assert.match(text, /\| \/study \(seed library\+session\) \| data \| band \| -189 \|/)
  assert.match(text, /\| \/study \(seed library\) \| data \| band \| -133 \|/)
})

test('the report says the mode each probe runs in, read from the probes (never "warning" for one that blocks)', () => {
  assert.equal(modeLine({ fold: 'warn', misalign: { md: 'block', xl: 'warn', tablet: 'warn', desktop: 'block' }, ragged: 'block' }), 'Chế độ: fold-budget cảnh báo; row-misalign chặn ở bề rộng điện thoại và cỡ thường, cảnh báo ở Rất lớn, cảnh báo trên 600 và dưới 1280, chặn từ 1280 ở cỡ thường; ragged-actions chặn.')
})
