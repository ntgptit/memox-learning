import assert from 'node:assert/strict'
import { test } from 'node:test'

import { audit, callSites, labelProblems, distribution, driftGroups, flatten, messageEntries, problemCount, quantityVars, repoReport, scanMessages } from './quantity-keys.mjs'

const area = (vi, en = vi) => `export const vi = {\n${vi}\n}\n\nexport const en: Record<keyof typeof vi, string> = {\n${en}\n}\n`

test('messageEntries reads ids, texts and lines of one locale, a text on the next line included', () => {
  const source = area("  'a.one': 'Câu {n}/{total}',\n  'a.two':\n    'Đã thuộc {percent}%',", "  'a.one': 'Question {n}/{total}',")
  assert.deepEqual(messageEntries(source, 'vi').map(({ id, text, line }) => [id, text, line]), [['a.one', 'Câu {n}/{total}', 2], ['a.two', 'Đã thuộc {percent}%', 3]])
  assert.deepEqual(messageEntries(source, 'en').map(({ id }) => id), ['a.one'])
})

test('flatten cuts plural bodies and reads number-percent as a percent', () => {
  assert.equal(flatten('{done} trên {total, plural, other {# thẻ}}, {percent}%'), '{done} trên {total}, {percent}%')
  assert.equal(flatten('{share, number, percent} done'), '{share}% done')
})

test('quantityVars finds ratios in vi and en, slashes with or without spaces, and percents with or without a space', () => {
  assert.deepEqual(quantityVars('Đang làm, câu {question} trên {total}'), ['question', 'total'])
  assert.deepEqual(quantityVars('{answered} of {total} questions'), ['answered', 'total'])
  assert.deepEqual(quantityVars('{score} / {max}'), ['score', 'max'])
  assert.deepEqual(quantityVars('{percent} % · Hộp {box}/{total}'), ['percent', 'box', 'total'])
  assert.deepEqual(quantityVars('Tên {name}, {count} thẻ'), [])
})

test('scanMessages joins the locales of one id', () => {
  const found = scanMessages([{ path: 'm.ts', text: area("  'x.a': 'Đã thuộc {percent} %',\n  'x.b': 'Không có số',", "  'x.a': '{percent}% learned',\n  'x.b': 'No number',") }])
  assert.deepEqual([...found.keys()], ['x.a'])
  assert.deepEqual(found.get('x.a'), { vars: ['percent'], where: ['m.ts:2', 'm.ts:7'], texts: { vi: 'Đã thuộc {percent} %', en: '{percent}% learned' } })
})

test('scanMessages reads the Korean block too, so a percent written by hand there is still caught', () => {
  const text = `${area("  'x.a': 'Đã thuộc {percent, number, ::percent scale/0.01}',", "  'x.a': '{percent, number, ::percent scale/0.01} learned',")}\nexport const ko: Record<keyof typeof vi, string> = {\n  'x.a': '{percent}% 암기',\n}\n`
  const found = scanMessages([{ path: 'm.ts', text }])
  assert.deepEqual(found.get('x.a')?.texts.ko, '{percent}% 암기')
  assert.deepEqual(found.get('x.a')?.where, ['m.ts:2', 'm.ts:6', 'm.ts:10'])
})

const catalogue = (keys) => ({
  OBJECTS: { attempt: '', format: '' },
  IDEAS: { progress: '', position: '', format: '' },
  QUANTITIES: { answered: {}, current: {}, total: {}, pct: { base: 'answered' } },
  KEYS: keys,
})

test('the original bug: one attempt, progress measured by answered on one key and by the current question on another', () => {
  const keys = {
    'home.next.exam.bar': { object: 'attempt', idea: 'progress', vars: { answered: 'answered', total: 'total' } },
    'home.exam.running': { object: 'attempt', idea: 'progress', vars: { question: 'current', total: 'total' } },
  }
  const [group] = driftGroups(keys, catalogue(keys).QUANTITIES)
  assert.equal(group.group, 'attempt · progress')
  assert.deepEqual(group.problems, [{ kind: 'measure', detail: { answered: ['home.next.exam.bar'], current: ['home.exam.running'] } }])
})

test('a name drift: one quantity under two placeholder names in a group', () => {
  const keys = {
    a: { object: 'attempt', idea: 'progress', vars: { answered: 'answered', total: 'total' } },
    b: { object: 'attempt', idea: 'progress', vars: { count: 'answered', total: 'total' } },
  }
  const [group] = driftGroups(keys, catalogue(keys).QUANTITIES)
  assert.deepEqual(group.problems, [{ kind: 'name', quantity: 'answered', detail: { answered: ['a'], count: ['b'] } }])
})

test('a percent counts as its base, other ideas and formatters never drift', () => {
  const keys = {
    a: { object: 'attempt', idea: 'progress', vars: { answered: 'answered', total: 'total' } },
    b: { object: 'attempt', idea: 'progress', vars: { pct: 'pct' } },
    c: { object: 'attempt', idea: 'position', vars: { number: 'current', total: 'total' } },
    d: { object: 'format', idea: 'format', vars: { value: 'current' } },
    e: { ignore: 'not a ratio' },
  }
  assert.deepEqual(driftGroups(keys, catalogue(keys).QUANTITIES), [])
})

test('audit reports unknown, stale and mismatched entries', () => {
  const found = new Map([['new.key', { vars: ['a', 'b'], where: [] }], ['listed', { vars: ['answered', 'total'], where: [] }]])
  const keys = {
    listed: { object: 'attempt', idea: 'progress', vars: { done: 'answered', total: 'total' } },
    gone: { object: 'attempt', idea: 'nope', vars: { x: 'missing' } },
  }
  const result = audit(found, catalogue(keys))
  assert.deepEqual(result.unknown, ['new.key'])
  assert.deepEqual(result.stale, ['gone'])
  assert.deepEqual(result.vars.map(({ id, message }) => `${id}: ${message}`), [
    'listed: the message shows {answered}, {total}, the catalogue lists {done}, {total}',
    'gone: idea "nope" is not in IDEAS',
    'gone: quantity "missing" is not in QUANTITIES',
  ])
  assert.equal(problemCount({ ...result, drift: [] }), 5)
})

test('a PENDING group is reported with its reason but not counted; a PENDING entry with no drift left is a problem', () => {
  const keys = {
    a: { object: 'attempt', idea: 'progress', vars: { answered: 'answered', total: 'total' } },
    b: { object: 'attempt', idea: 'progress', vars: { question: 'current', total: 'total' } },
  }
  const found = new Map([['a', { vars: ['answered', 'total'], where: [] }], ['b', { vars: ['question', 'total'], where: [] }]])
  const waiting = audit(found, { ...catalogue(keys), PENDING: { 'attempt · progress': 'owner decides' } })
  assert.equal(waiting.drift[0].pending, 'owner decides')
  assert.equal(problemCount(waiting), 0)
  const settled = audit(found, { ...catalogue({ a: keys.a }), PENDING: { 'attempt · progress': 'owner decides' } })
  assert.deepEqual(settled.vars, [{ id: 'attempt · progress', message: 'listed in PENDING but no longer drifts: remove the entry' }])
  assert.equal(problemCount(settled), 2)
})

test('one label, one group: "Đã thuộc" on the BR-CAT-01 average is reported, and a learned-share key without the word too', () => {
  const labels = { 'deck · learned-share': { vi: 'Đã thuộc', en: 'learned' } }
  const keys = {
    'deck.cover.learned': { object: 'deck', idea: 'learned-share', vars: { percent: 'learned' } },
    'home.studying.learned': { object: 'deck', idea: 'progress', vars: { percent: 'average' } },
    'deck.share': { object: 'deck', idea: 'learned-share', vars: { percent: 'learned' } },
    'review.box.learned': { object: 'card', idea: 'box', vars: { percent: 'box' } },
  }
  const found = new Map([
    ['deck.cover.learned', { texts: { vi: 'Đã thuộc {percent}%', en: '{percent}% learned' } }],
    ['home.studying.learned', { texts: { vi: 'Đã thuộc {percent}%', en: '{percent}% learned' } }],
    ['deck.share', { texts: { vi: 'Tiến độ {percent}%', en: 'Progress {percent}%' } }],
    ['review.box.learned', { texts: { vi: '{percent} % · Đã thuộc', en: '{percent}% · Learned' } }],
  ])
  assert.deepEqual(labelProblems(found, keys, labels).map(({ id }) => id), ['home.studying.learned', 'deck.share'])
})

test('callSites finds quoted ids with their lines', () => {
  const sites = callSites([{ path: 'a.tsx', text: "x\nt('home.exam.running', {})\nconst k = \"home.exam.running\"" }], ['home.exam.running', 'other.id'])
  assert.deepEqual(Object.fromEntries(sites), { 'home.exam.running': ['a.tsx:2', 'a.tsx:3'], 'other.id': [] })
})

test('distribution counts keys, quantities and ideas per object', () => {
  const keys = {
    a: { object: 'attempt', idea: 'progress', vars: { answered: 'answered', total: 'total' } },
    b: { object: 'attempt', idea: 'position', vars: { number: 'current', total: 'total' } },
    c: { ignore: 'x' },
  }
  assert.deepEqual(distribution(keys), [{ object: 'attempt', keys: 2, quantities: 3, ideas: ['position', 'progress'] }])
})

test('the repo: every quantity message is catalogued and the catalogue is not stale', () => {
  const report = repoReport()
  assert.deepEqual(report.unknown, [])
  assert.deepEqual(report.stale, [])
  assert.deepEqual(report.vars, [])
})

test('the repo: no drift group outside PENDING (M24 P2)', () => {
  assert.deepEqual(repoReport().drift.filter((group) => group.pending === undefined).map((group) => group.group), [])
})

// One object, one main number on every screen (M24 P2b, defect 2026-12-11-home-deck-percent-differs-from-deck-tab): the home page showed a deck as
// "Tiến độ N%" (the BR-CAT-01 average) while the deck tab and the deck page showed "Đã thuộc N%". Q1 grouped by (object, idea), and the home key had
// its own idea, so nothing compared the number on the bar of a deck across screens.
test('primaryProblems: a key drawing an object main number must measure the quantity PRIMARY gives that object', async () => {
  const { primaryProblems } = await import('./quantity-keys.mjs')
  const quantities = { learned: {}, pct: { base: 'learned' }, avg: { base: 'box' }, answered: {}, total: {} }
  const keys = {
    'deck.cover.learned': { object: 'deck', idea: 'learned-share', primary: true, vars: { percent: 'pct' } },
    'home.studying.progress': { object: 'deck', idea: 'progress', primary: true, vars: { percent: 'avg' } },
    'deck.other': { object: 'deck', idea: 'progress', vars: { percent: 'avg' } },
    'exam.bar': { object: 'attempt', idea: 'progress', primary: true, vars: { answered: 'answered', total: 'total' } },
  }
  assert.deepEqual(primaryProblems(keys, { deck: 'learned', story: 'pct' }, quantities), [
    { id: 'home.studying.progress', message: 'draws the main number of deck but measures avg (base box); PRIMARY says learned (every screen shows one number per object)' },
    { id: 'exam.bar', message: 'is marked primary but PRIMARY names no quantity for attempt' },
    { id: 'story', message: 'PRIMARY names a main number for story but no key is marked primary' },
  ])
})

test('the repo: every key that draws an object main number measures the one PRIMARY quantity of that object', async () => {
  const report = repoReport()
  assert.deepEqual(report.primary, [])
  // Each object that shows a main number is declared, and the deck is one of them.
  const { PRIMARY } = await import('./quantity-catalogue.mjs')
  assert.equal(PRIMARY.deck, 'deck-learned-percent')
})

// One percent format for the app (M24 P2b part 2): every percent goes through ICU `{n, number, ::percent scale/0.01}` (a whole 0..100 number,
// printed by Intl: "8%" in vi and en). "{n} %", "{n}%" and "{n, number}%" each wrote the sign by hand, and vi had both "8 %" and "8%".
test('percentFormatProblems: a percent written by hand is a problem; the ICU percent skeleton is the one way', async () => {
  const { percentFormatProblems, PERCENT_FORMAT } = await import('./quantity-keys.mjs')
  assert.equal(PERCENT_FORMAT, '::percent scale/0.01')
  const found = scanMessages([{ path: 'm.ts', text: area(
    "  'a.space': 'Đã đọc {percent} % truyện',\n  'a.tight': '{value}%',\n  'a.number': 'Đã thuộc {percent, number}%',\n  'a.style': 'Đang tải {percent, number, percent}',\n  'a.ok': 'Đã thuộc {percent, number, ::percent scale/0.01}',\n  'a.ratio': '{done} trên {total}',",
    "  'a.space': 'Read {percent}% of the story',\n  'a.tight': '{value}%',\n  'a.number': '{percent, number}% learned',\n  'a.style': 'Uploading {percent, number, percent}',\n  'a.ok': '{percent, number, ::percent scale/0.01} learned',\n  'a.ratio': '{done} of {total}',") }])
  // A fraction style percent ({n, number, percent}) is a second way too: it takes 0..1 where every other percent takes 0..100.
  assert.deepEqual(percentFormatProblems(found).map(({ id }) => id), ['a.space', 'a.tight', 'a.number', 'a.style'])
  assert.deepEqual(found.get('a.ok')?.vars, ['percent'], 'the skeleton still reads as a percent of {percent}')
})

test('the repo: every percent message uses the one ICU percent format', async () => {
  assert.deepEqual(repoReport().format, [])
})
