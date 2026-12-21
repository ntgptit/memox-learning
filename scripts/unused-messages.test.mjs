import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'

import { classify, KEEP, keysOf, referencesOf, run, withoutKeys } from './unused-messages.mjs'

/** A checkout with one area file (AREA) and the given source files; returns its root. */
function checkout(files) {
  const root = mkdtempSync(join(tmpdir(), 'unused-messages-'))
  for (const [path, text] of Object.entries({ 'apps/web/src/l10n/messages/decks.ts': AREA, ...files })) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  return root
}

function runAt(root, argv) {
  const lines = []
  const code = run(argv, { root, log: (line) => lines.push(line) })
  return { code, out: lines.join('\n') }
}

const AREA = [
  "export const vi = {",
  "  'deck.title': 'Bộ thẻ',",
  "  // a comment",
  "  'deck.long':",
  "    'Một câu dài',",
  "  'study.step.review': 'Ôn',",
  "} as const",
  "",
  "export const en: Record<keyof typeof vi, string> = {",
  "  'deck.title': 'Decks',",
  "  'deck.long':",
  "    'A long sentence',",
  "  'study.step.review': 'Review',",
  "}",
].join('\n')

test('keysOf: the ids of one locale block, a value on the next line included', () => {
  assert.deepEqual(keysOf(AREA, 'vi'), ['deck.title', 'deck.long', 'study.step.review'])
  assert.deepEqual(keysOf(AREA, 'en'), ['deck.title', 'deck.long', 'study.step.review'])
  assert.deepEqual(keysOf(AREA, 'ko'), [])
})

test('classify: an id written as a string in product code is used; one written nowhere is unused', () => {
  const refs = referencesOf([{ path: 'src/a.tsx', text: "t('deck.title')" }])
  assert.deepEqual(classify(['deck.title', 'deck.long'], refs), { unused: ['deck.long'], dynamic: [], testOnly: [], kept: [] })
})

test('classify: an id with signs other than letters and dots (":") is still found as a string', () => {
  const refs = referencesOf([{ path: 'src/a.ts', text: "const SORT = { 'name:asc': 'deck.list.sort.name:asc' } as const" }])
  assert.deepEqual(classify(['deck.list.sort.name:asc'], refs).unused, [])
})

test('classify: an id a template or a concatenation can build is "dynamic", with where it is built', () => {
  const refs = referencesOf([
    { path: 'src/a.tsx', text: 'const x = 1\nt(`study.step.${step}`)' },
    { path: 'src/b.ts', text: "const id = 'deck.' + name" },
  ])
  const result = classify(['study.step.review', 'deck.long', 'other.key'], refs)
  assert.deepEqual(result.unused, ['other.key'])
  assert.deepEqual(result.dynamic.map((row) => row.id), ['study.step.review', 'deck.long'])
  assert.match(result.dynamic[0].by[0], /study\.step\.\$\{step\}.*src\/a\.tsx:2/)
})

test('classify: a suffix template (`${base}.title`) also counts as a builder', () => {
  const refs = referencesOf([{ path: 'src/a.tsx', text: 't(`${base}.title`)' }])
  assert.deepEqual(classify(['deck.title'], refs).dynamic.map((row) => row.id), ['deck.title'])
})

test('classify: an id named only in tests is "test-only"; a template in a test builds nothing', () => {
  const refs = referencesOf([
    { path: 'src/a.test.tsx', text: "expect(t('deck.title'))\nt(`deck.${x}`)" },
  ])
  const result = classify(['deck.title', 'deck.long'], refs)
  assert.deepEqual(result.testOnly.map((row) => row.id), ['deck.title'])
  assert.deepEqual(result.unused, ['deck.long'])
})

test('referencesOf: a template with no fixed text passed to t() is listed as unreadable; other templates are ignored', () => {
  const refs = referencesOf([{ path: 'src/a.tsx', text: 't(`${area}.${name}`)\nconst url = `${base}${path}`\nconst c = `p-4 ${extra}`' }])
  assert.deepEqual(refs.opaque.map((row) => row.where), ['src/a.tsx:1'])
  assert.equal(refs.patterns.length, 0)
})

test('withoutKeys: deletes an entry in both locales, its value on the next line too, and keeps the rest', () => {
  const after = withoutKeys(AREA, ['deck.long'])
  assert.deepEqual(keysOf(after, 'vi'), ['deck.title', 'study.step.review'])
  assert.deepEqual(keysOf(after, 'en'), ['deck.title', 'study.step.review'])
  assert.doesNotMatch(after, /long sentence|Một câu dài/)
  assert.match(after, /\/\/ a comment/)
})

test('referencesOf: an id reached through a map (t(LABEL[x])) or an object field ({ labelKey }) is written as a string, so it is used', () => {
  const refs = referencesOf([
    { path: 'src/a.tsx', text: "const LABEL = { title: 'deck.title' } as const\nt(LABEL[x])" },
    { path: 'src/b.tsx', text: "const ROW = { labelKey: 'deck.long' }\nt(ROW.labelKey)" },
  ])
  assert.deepEqual(classify(['deck.title', 'deck.long'], refs), { unused: [], dynamic: [], testOnly: [], kept: [] })
})

test('run --check: exit 1 only for unused ids, with the id, its file and line, and how to fix it', () => {
  const root = checkout({ 'apps/web/src/a.tsx': "t('deck.title')\nt(`study.step.${step}`)" })
  try {
    const { code, out } = runAt(root, ['--check'])
    assert.equal(code, 1)
    assert.match(out, /unused {5}deck\.long {2}\(apps\/web\/src\/l10n\/messages\/decks\.ts:4\)/)
    assert.match(out, /--fix/)
    assert.match(out, /dynamic {4}study\.step\.review/)
  } finally {
    rmSync(root, { recursive: true })
  }
})

test('run --check: exit 0 when the only ids left unwritten are dynamic or test-only', () => {
  const root = checkout({
    'apps/web/src/a.tsx': "t('deck.title')\nt(`study.step.${step}`)",
    'apps/web/e2e/decks.spec.ts': "expect(t('deck.long'))",
  })
  try {
    const { code, out } = runAt(root, ['--check'])
    assert.equal(code, 0)
    assert.match(out, /0 unused, 1 maybe built at run time, 1 named only in tests/)
  } finally {
    rmSync(root, { recursive: true })
  }
})

test('run: the showcase (apps/web/src/app/dev) counts as a use; apps/web/tests is scanned as test code', () => {
  const root = checkout({
    'apps/web/src/app/dev/showcase.tsx': "t('deck.title')",
    'apps/web/tests/render.tsx': "t('deck.long')",
    'apps/web/src/b.tsx': "t('study.step.review')",
  })
  try {
    const { code, out } = runAt(root, ['--check'])
    assert.equal(code, 0)
    assert.match(out, /0 unused, 0 maybe built at run time, 1 named only in tests/)
    assert.match(out, /test-only {2}deck\.long/)
  } finally {
    rmSync(root, { recursive: true })
  }
})

test('run --fix: deletes the unused ids from both locales and then passes --check', () => {
  const root = checkout({ 'apps/web/src/a.tsx': "t('deck.title')\nt('study.step.review')" })
  try {
    assert.equal(runAt(root, ['--fix']).code, 0)
    const area = readFileSync(join(root, 'apps/web/src/l10n/messages/decks.ts'), 'utf8')
    assert.deepEqual(keysOf(area, 'vi'), ['deck.title', 'study.step.review'])
    assert.deepEqual(keysOf(area, 'en'), ['deck.title', 'study.step.review'])
    assert.equal(runAt(root, ['--check']).code, 0)
  } finally {
    rmSync(root, { recursive: true })
  }
})

test('classify: an id under a KEEP prefix is "kept" with its reason, never unused', () => {
  const refs = referencesOf([])
  const result = classify(['planned.feature.title', 'deck.long'], refs, [{ prefix: 'planned.feature.', reason: 'planned WP' }])
  assert.deepEqual(result.unused, ['deck.long'])
  assert.deepEqual(result.kept, [{ id: 'planned.feature.title', reason: 'planned WP' }])
})

test('KEEP: every entry has a prefix ending in a dot and a reason', () => {
  for (const entry of KEEP) {
    assert.match(entry.prefix, /^[a-z][\w.]*\.$/)
    assert.ok(entry.reason.length > 10)
  }
})

test('limit (known): a suffix concatenation (x + \'.title\') builds nothing the script can see', () => {
  const refs = referencesOf([{ path: 'src/a.tsx', text: "t(base + '.title')" }])
  assert.deepEqual(classify(['deck.title'], refs).unused, ['deck.title'])
})

test('limit (known): a template with no fixed text is reported only when it is the argument of t()', () => {
  const refs = referencesOf([{ path: 'src/a.tsx', text: 'const id = `${area}.${name}`\nt(id)' }])
  assert.deepEqual(refs.opaque, [])
})
