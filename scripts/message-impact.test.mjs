import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { CATALOGUE_PROVIDERS, changedMessageIds, MESSAGE_AREA, messageUsers } from './message-impact.mjs'
import { isTestFile, planSymbolImpact } from './symbol-impact.mjs'
import { readSources } from './unit-affected.mjs'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')

test('the ids of the entries a diff adds, removes or rewrites, in either locale', () => {
  const diff = [
    'diff --git a/apps/web/src/l10n/messages/decks.ts b/apps/web/src/l10n/messages/decks.ts',
    '--- a/apps/web/src/l10n/messages/decks.ts',
    '+++ b/apps/web/src/l10n/messages/decks.ts',
    '@@ -2 +2 @@',
    "-  'deck.title': 'Bo the',",
    "+  'deck.title': 'Bộ thẻ',",
    '@@ -9,0 +10 @@',
    "+  'deck.new': 'Mới',",
    '@@ -20 +20,0 @@',
    "-  'deck.old': 'Old',",
  ].join('\n')
  assert.deepEqual(changedMessageIds(diff), ['deck.title', 'deck.new', 'deck.old'])
})

test('blank lines, comments and the no-newline marker change no id', () => {
  const diff = "@@ -3,0 +4,3 @@\n+\n+  // Deck list\n+  'deck.list': 'Danh sách',\n\\ No newline at end of file\n"
  assert.deepEqual(changedMessageIds(diff), ['deck.list'])
})

test('any other changed line is not read: the file is followed by name as before', () => {
  assert.equal(changedMessageIds("@@ -1 +1 @@\n-export const vi = {\n+export const vi = Object.freeze({\n"), null)
  // The second line of an entry written over two lines carries no id.
  assert.equal(changedMessageIds("@@ -4 +4 @@\n-    'Bo the dai',\n+    'Bộ thẻ dài',\n"), null)
})

const W = 'apps/web/src'
const sources = new Map([
  [`${W}/l10n/messages/decks.ts`, "export const vi = {\n  'deck.title': 'Bộ thẻ',\n} as const\n"],
  [`${W}/features/decks/ui/deck-title.tsx`, "export const DeckTitle = ({ t }) => t('deck.title')\n"],
  [`${W}/features/decks/ui/deck-status.tsx`, 'export const DeckStatus = ({ t, status }) => t(`deck.status.${status}`)\n'],
  [`${W}/features/decks/ui/deck-sort.tsx`, "export const sortLabel = (t, sort) => t('deck.sort.' + sort)\n"],
  [`${W}/features/decks/ui/deck-title.test.tsx`, "it('names the id', () => expect(t('deck.title')).toBe('Bộ thẻ'))\n"],
  [`${W}/features/home/ui/home.tsx`, "export const Home = ({ t }) => t('home.title')\n"],
])

test('the users of an id: files that write it, build it from a template or a concatenation, tests included, area files never', () => {
  assert.deepEqual(messageUsers(['deck.title'], sources), [`${W}/features/decks/ui/deck-title.tsx`, `${W}/features/decks/ui/deck-title.test.tsx`])
  assert.deepEqual(messageUsers(['deck.status.due'], sources), [`${W}/features/decks/ui/deck-status.tsx`])
  assert.deepEqual(messageUsers(['deck.sort.name'], sources), [`${W}/features/decks/ui/deck-sort.tsx`])
  assert.deepEqual(messageUsers(['deck.gone'], sources), [])
})

test('a template with no fixed text inside t() can be any id: its file uses every id', () => {
  const withOpaque = new Map([...sources, [`${W}/shared/ui/label.tsx`, 'export const Label = ({ t, a, b }) => t(`${a}.${b}`)\n']])
  assert.deepEqual(messageUsers(['deck.gone'], withOpaque), [`${W}/shared/ui/label.tsx`])
})

test('the catalogue providers are real files', () => {
  for (const file of CATALOGUE_PROVIDERS) assert.ok(existsSync(resolve(repo, file)), `${file} is gone: update CATALOGUE_PROVIDERS`)
})

// Guard of the pattern unmeasured-assumption (defect 2026-12-11-gate-all-and-check-take-4-minutes): in the real repo, what an area file reaches
// through the catalogue itself (not through the users of its ids) stays small. A new file that hands MESSAGES to t() for many tests (a second
// render helper) makes one changed id run nearly every component test again: add it to CATALOGUE_PROVIDERS.
test('in the real repo, an area file reaches few tests through the catalogue itself', () => {
  const sources = readSources()
  const total = [...sources.keys()].filter(isTestFile).length
  const areas = [...sources.keys()].filter((file) => MESSAGE_AREA.test(file))
  assert.ok(areas.length > 10, `${areas.length} area files: did apps/web/src/l10n/messages move? Update MESSAGE_AREA`)
  const changed = areas.map((file) => ({ file, names: ['vi', 'en'] }))
  const { tests } = planSymbolImpact({ changed, sources, stopAt: new Set(CATALOGUE_PROVIDERS) })
  assert.ok(tests.length < total / 10, `${tests.length} of ${total} tests reached through the catalogue:\n${tests.join('\n')}`)
})
