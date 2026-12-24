// Tests of the explanation marks (WBS-EBK-LANG-TOOL-01/02). Every text here is invented.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { addChapterTitle, checkExplanations, classifyPrintedTexts, lostKorean, markExplanations } from './explanation-marks.mjs'
import { collectExpectedStringsForLanguage } from './check-visible-text.mjs'
import { loadKitSchema } from './strict-schema-guard.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const schema = await loadKitSchema(join(HERE, '..', '..'))

const heading = (blockId, title) => ({ blockId, kind: 'section-heading', payload: { title, level: 2 } })
const note = (blockId, body) => ({ blockId, kind: 'page-note', payload: { body, tone: 'info' } })
const chapter = (blocks, extra = {}) => ({
  schemaVersion: 1,
  templateKey: 'korean-grammar-in-use/beginner',
  minTemplateVersion: 1,
  chapterAccent: 'primary',
  ...extra,
  pages: [{ pageId: 'p1', pageOrder: 1, pageLabel: '1', pageKind: 'content', blocks }],
})

const DOC = chapter([
  heading('h-en', 'Let us practise'),
  heading('h-ko', '연습해 봅시다'),
  heading('h-usb', '이 USB는 누구의 것입니까?'),
  heading('h-mix', '마시다 (to drink)'),
  note('n-word', 'The ending 고 joins two short sentences in 이야기.'),
  note('n-lost', 'Compare the word 산 with the word 강 in the picture below.'),
  note('n-empty', ''),
  note('n-none', ''),
])
const TR = {
  en: { 'note:n-empty': 'A small correction.', 'block:h-ko': 'Let us practise it' },
  vi: {
    'block:h-en': 'Cùng luyện tập',
    'block:h-ko': 'Cùng luyện tập nhé',
    'block:h-usb': 'Chiếc USB này của ai?',
    'block:h-mix': '마시다 (uống)',
    'note:n-word': 'Đuôi 고 nối hai câu ngắn trong 이야기.',
    'note:n-lost': 'So sánh từ núi với từ sông trong tranh dưới đây.',
    'note:n-empty': 'Một chỗ đính chính nhỏ.',
  },
}
const MARKED = ['block:h-en', 'block:h-mix', 'note:n-empty', 'note:n-word']

test('separates explanations, learning text and texts a person must read', () => {
  assert.deepEqual(classifyPrintedTexts(schema, DOC, TR), { explanation: MARKED, review: ['note:n-lost'] })
})

test('a text that every translation prints unchanged is a name, not an explanation', () => {
  const doc = chapter([heading('h-ktx', 'KTX')])
  assert.deepEqual(classifyPrintedTexts(schema, doc, { vi: { 'block:h-ktx': 'KTX' } }).explanation, [])
})

test('an unknown translation never turns a mixed text into an explanation', () => {
  const doc = chapter([note('n', 'Compare the word 산 with the word 강.')])
  assert.deepEqual(classifyPrintedTexts(schema, doc, {}), { explanation: [], review: ['note:n'] })
})

test('marking changes only the list, gives the same result twice, and validates', () => {
  const first = markExplanations(schema, DOC, TR)
  assert.deepEqual(first.document.explanation, { language: 'en', keys: MARKED })
  assert.deepEqual(first.review, ['note:n-lost'])
  assert.deepEqual({ ...first.document, explanation: undefined }, { ...DOC, explanation: undefined })
  assert.equal(JSON.stringify(markExplanations(schema, first.document, TR).document), JSON.stringify(first.document))
  assert.equal(schema.ebookChapterDocumentSchema.safeParse(first.document).success, true)
})

test('keeps what a person decided, both ways, and drops keys that left the chapter', () => {
  const doc = { ...DOC, explanation: { language: 'en', keys: ['note:n-lost', 'note:gone'] } }
  const out = markExplanations(schema, doc, TR, { learning: ['block:h-mix'] })
  assert.deepEqual(out.document.explanation.keys, ['block:h-en', 'note:n-empty', 'note:n-lost', 'note:n-word'])
  assert.deepEqual(out.review, [])
})

test('a chapter without explanations gets no list', () => {
  assert.equal('explanation' in markExplanations(schema, chapter([heading('h', '연습')]), TR).document, false)
})

const codes = (errors) => errors.map((line) => line.split(':')[0])
const withKeys = (keys, doc = DOC) => ({ ...doc, explanation: { language: 'en', keys } })

test('blocks unmarked and undecided texts of a book that prints its explanations in English', () => {
  assert.deepEqual(codes(checkExplanations(schema, DOC, TR).errors), [...MARKED.map(() => 'EXPLANATION_UNMARKED'), 'EXPLANATION_REVIEW'])
  assert.deepEqual(checkExplanations(schema, withKeys(MARKED), TR, { learning: ['note:n-lost'] }).errors, [])
})

test('a book without an English layer is not asked for marks', () => {
  assert.deepEqual(checkExplanations(schema, DOC, { vi: TR.vi }).errors, [])
})

test('blocks a mark on Korean text and a mark with nothing to show', () => {
  const doc = withKeys([...MARKED, 'block:h-ko', 'note:n-none'])
  assert.deepEqual(codes(checkExplanations(schema, doc, TR, { learning: ['note:n-lost'] }).errors), ['EXPLANATION_IS_LEARNING', 'EXPLANATION_EMPTY'])
})

test('blocks a translation that loses Korean words, blanks or the leading number', () => {
  const doc = withKeys(['note:a', 'note:b', 'note:c'], chapter([note('a', 'Use 산 and 강 here.'), note('b', 'Write {{blank}} and {{blank}}.'), note('c', '2. Look again.')]))
  const vi = { 'note:a': 'Dùng 산 ở đây.', 'note:b': 'Viết {{blank}}.', 'note:c': 'Hãy xem lại.' }
  const { errors, coverage } = checkExplanations(schema, doc, { en: {}, vi })
  assert.deepEqual(codes(errors), ['EXPLANATION_KOREAN_LOST(vi)', 'EXPLANATION_BLANK_LOST(vi)', 'EXPLANATION_NUMBER_LOST(vi)'])
  assert.deepEqual(coverage.vi, { translated: 3, total: 3 })
})

test('lostKorean ignores markup and answer marks', () => {
  assert.deepEqual(lostKorean('**산** and [[k1|강]]', 'núi 산, sông 강'), [])
  assert.deepEqual(lostKorean('산 and 강', '산'), ['강'])
})

test('the visible-text guard expects each explanation in the picked language, and everything else as printed', () => {
  const doc = withKeys(MARKED)
  const texts = (lang) => collectExpectedStringsForLanguage(doc, TR, lang).map((item) => item.text)
  assert.ok(texts('vi').includes('Cùng luyện tập'))
  assert.ok(!texts('vi').includes('Let us practise'))
  assert.ok(texts('vi').includes('Một chỗ đính chính nhỏ.'))
  assert.ok(texts('vi').includes('연습해 봅시다'))
  assert.ok(texts('en').includes('Let us practise'))
  assert.ok(texts('en').includes('A small correction.'))
})

test('the visible-text guard names only block kinds that exist', () => {
  const source = readFileSync(join(HERE, 'check-visible-text.mjs'), 'utf8')
  const kinds = [...source.matchAll(/^ {4}case '([a-z-]+)':/gm)].map((match) => match[1])
  assert.ok(kinds.length > 10)
  assert.deepEqual(kinds.filter((kind) => !schema.isKnownEbookBlockKind(kind)), [])
})

test('the command marks a file in place only with --write, and fails while a text waits for a person', () => {
  const dir = mkdtempSync(join(tmpdir(), 'explanation-marks-'))
  try {
    const file = join(dir, 'unit-01.document.json')
    const source = JSON.stringify(DOC, null, 2)
    writeFileSync(file, source)
    for (const code of ['en', 'vi']) writeFileSync(join(dir, `unit-01.${code}.translations.json`), JSON.stringify(TR[code]))
    const run = (...args) => spawnSync(process.execPath, ['--experimental-strip-types', join(HERE, 'mark-explanations.mjs'), ...args, file], { encoding: 'utf8' })

    const dry = run()
    assert.equal(dry.status, 1, dry.stderr)
    assert.match(dry.stdout, /note:n-lost/)
    assert.equal(readFileSync(file, 'utf8'), source)

    writeFileSync(join(dir, 'unit-01.explanation-review.json'), JSON.stringify({ learning: ['note:n-lost'] }))
    const written = run('--write')
    assert.equal(written.status, 0, written.stdout + written.stderr)
    const saved = readFileSync(file, 'utf8')
    assert.deepEqual(JSON.parse(saved).explanation.keys, MARKED)
    assert.equal(run('--write').status, 0)
    assert.equal(readFileSync(file, 'utf8'), saved)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('the chapter title of the table of contents takes the translation of the heading with the same text', () => {
  const doc = chapter([heading('h-other', 'Let us practise'), { blockId: 'h-title', kind: 'section-heading', payload: { title: 'Tenses', level: 2 } }], { explanation: { language: 'en', keys: ['block:h-title'] } })
  const layers = { en: { 'note:x': 'a' }, vi: { 'block:h-title': 'Thì' }, ja: {}, fr: { 'block:h-title': 'Temps', 'chapter:title': 'Les temps' } }
  const { translations, untranslated } = addChapterTitle(schema, doc, 'Tenses', layers)
  assert.deepEqual(translations.vi, { 'block:h-title': 'Thì', 'chapter:title': 'Thì' })
  assert.deepEqual(translations.fr, layers.fr, 'a title written by a person stays')
  assert.deepEqual(translations.ja, {}, 'a language without the heading gets no title')
  assert.deepEqual(untranslated, ['en', 'ja'])
  assert.deepEqual(layers.vi, { 'block:h-title': 'Thì' }, 'the input is not changed')
  const none = addChapterTitle(schema, doc, 'Good Things to Know', { vi: { 'block:h-title': 'Thì' } })
  assert.deepEqual([none.translations, none.untranslated], [{ vi: { 'block:h-title': 'Thì' } }, ['vi']])
  const korean = chapter([{ blockId: 'h-title', kind: 'section-heading', payload: { title: '시제', level: 1 } }])
  assert.deepEqual(addChapterTitle(schema, korean, '시제', { vi: { 'block:h-title': 'Thì' } }).translations.vi, { 'block:h-title': 'Thì' }, 'a title in the learning language stays')
  for (const [code, layer] of Object.entries(translations)) assert.deepEqual(schema.checkTranslationKeyCoverage(doc, layer, []).unexpected.filter((key) => key === 'chapter:title'), [], code)
})
