import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { applyAllowList, codeOnly, featureStars, findOrphans, isChecked, mentions, readModule, resolveSpecifier, variableNames } from './orphan-exports.mjs'

const SCRIPT = fileURLToPath(new URL('./orphan-exports.mjs', import.meta.url))
const LIB = 'apps/web/src/shared/lib'
const names = (orphans) => orphans.map((item) => `${item.file.split('/').slice(-1)[0]}#${item.name}${item.local ? ' (local)' : ''}`)
const orphansOf = (files) => names(findOrphans(new Map(Object.entries(files))))

test('isChecked takes feature indexes and shared lib, hooks, ui; never tests or other folders', () => {
  assert.equal(isChecked('apps/web/src/features/decks/index.ts'), true)
  assert.equal(isChecked(`${LIB}/dates.ts`), true)
  assert.equal(isChecked('apps/web/src/shared/hooks/use-t.ts'), true)
  assert.equal(isChecked('apps/web/src/shared/ui/objects/deck-cover.tsx'), true)
  assert.equal(isChecked(`${LIB}/dates.test.ts`), false)
  assert.equal(isChecked('apps/web/src/features/decks/domain/deck.ts'), false)
  assert.equal(isChecked('apps/web/src/shared/stores/appearance-store.ts'), false)
})

test('readModule lists declarations, export lists, re-exports and every kind of import', () => {
  const module = readModule(
    [
      "import { a, type B, c as d } from './x'",
      "import Def, { e } from './y'",
      "import * as all from './z'",
      "import './side'",
      'import {',
      '  multi,',
      '  // a comment',
      '  line,',
      "} from './w'",
      'export const ONE = 1',
      'export async function two() {}',
      'export type Three = string',
      'export interface Four {}',
      'const five = 5',
      'export { five as FIVE }',
      "export { six, type Seven as Eight } from './v'",
      "export * from './u'",
      'export default function () {}',
      "const lazy = () => import('./lazy')",
    ].join('\n'),
  )
  assert.deepEqual(module.own.map((item) => item.name), ['ONE', 'two', 'Three', 'Four', 'FIVE', 'default'])
  assert.deepEqual(module.reexports.map((item) => `${item.imported}>${item.exported}@${item.specifier}`), ['six>six@./v', 'Seven>Eight@./v', '*>*@./u'])
  assert.deepEqual(
    module.uses.map((use) => `${use.specifier}:${use.names === null ? '*' : use.names.join(',')}`),
    ['./x:a,B,c', './y:e,default', './z:*', './w:multi,line', './side:*', './lazy:*'],
  )
})

test('resolveSpecifier follows @/ and relative paths to a known file, with or without extension or index', () => {
  const known = new Set([`${LIB}/dates.ts`, 'apps/web/src/shared/ui/index.ts'])
  assert.equal(resolveSpecifier('apps/web/src/app/main.tsx', '@/shared/lib/dates', known), `${LIB}/dates.ts`)
  assert.equal(resolveSpecifier(`${LIB}/other.ts`, './dates', known), `${LIB}/dates.ts`)
  assert.equal(resolveSpecifier('apps/web/src/app/main.tsx', '@/shared/ui', known), 'apps/web/src/shared/ui/index.ts')
  assert.equal(resolveSpecifier('apps/web/src/app/main.tsx', 'react', known), null)
})

test('an export only a test imports is an orphan; one a non-test file imports is not', () => {
  assert.deepEqual(
    orphansOf({
      [`${LIB}/dates.ts`]: 'export const used = 1\nexport const testOnly = 2\n',
      [`${LIB}/dates.test.ts`]: "import { testOnly, used } from './dates'\n",
      'apps/web/src/app/main.tsx': "import { used } from '@/shared/lib/dates'\n",
    }),
    ['dates.ts#testOnly'],
  )
})

test('a type counts like a value, and a type-only import uses it', () => {
  assert.deepEqual(
    orphansOf({
      [`${LIB}/kinds.ts`]: 'export type Used = 1\nexport interface Unused {}\n',
      'apps/web/src/app/main.tsx': "import type { Used } from '@/shared/lib/kinds'\n",
    }),
    ['kinds.ts#Unused'],
  )
})

test('an export its own file still uses is marked local (kept for tests), not dead', () => {
  assert.deepEqual(
    orphansOf({
      [`${LIB}/sizes.ts`]: '// LIMIT in a comment does not count\nexport const LIMIT = 3\nexport const GONE = 4\nexport function fits(n: number) { return n <= LIMIT }\n',
      'apps/web/src/app/main.tsx': "import { fits } from '@/shared/lib/sizes'\n",
    }),
    ['sizes.ts#LIMIT (local)', 'sizes.ts#GONE'],
  )
})

test('a name used through a barrel, a rename or export * counts as used at its definition', () => {
  const files = {
    'apps/web/src/shared/ui/deck-cover.tsx': 'export function DeckCover() {}\nexport type DeckCoverProps = {}\n',
    'apps/web/src/shared/ui/logo.tsx': 'export function Logo() {}\nexport const LOGO_SIZE = 1\n',
    'apps/web/src/shared/ui/index.ts': "export { DeckCover as Cover, type DeckCoverProps } from './deck-cover'\nexport * from './logo'\n",
    'apps/web/src/app/main.tsx': "import { Cover, Logo } from '@/shared/ui'\n",
  }
  assert.deepEqual(orphansOf(files), ['deck-cover.tsx#DeckCoverProps', 'logo.tsx#LOGO_SIZE'])
})

test('a whole-module use (namespace import, side effect, import()) uses every export', () => {
  assert.deepEqual(
    orphansOf({
      [`${LIB}/a.ts`]: 'export const x = 1\n',
      [`${LIB}/b.ts`]: 'export const y = 1\n',
      'apps/web/src/app/main.tsx': "import * as a from '@/shared/lib/a'\nconst b = () => import('@/shared/lib/b')\n",
    }),
    [],
  )
})

test("a feature index's re-export is reported at the index when no other file imports it", () => {
  const files = {
    'apps/web/src/features/decks/domain/deck.ts': 'export function deckName() {}\nexport function deckSize() {}\n',
    'apps/web/src/features/decks/index.ts': "export { deckName, deckSize } from './domain/deck'\n",
    'apps/web/src/features/decks/ui/deck-view.tsx': "import { deckSize } from '../domain/deck'\n",
    'apps/web/src/features/study/screens/study.tsx': "import { deckName } from '@/features/decks'\n",
  }
  assert.deepEqual(orphansOf(files), ['index.ts#deckSize'])
})

test('tests, e2e and apps/web/tests never count as users', () => {
  assert.deepEqual(
    orphansOf({
      [`${LIB}/a.ts`]: 'export const x = 1\n',
      'apps/web/e2e/fixture.ts': "import { x } from '../src/shared/lib/a'\n",
      'apps/web/tests/render.tsx': "import { x } from '../src/shared/lib/a'\n",
    }),
    ['a.ts#x'],
  )
})

test('applyAllowList splits fresh, allowed, stale and unreasoned entries', () => {
  const orphans = [
    { file: 'f.ts', name: 'a', line: 1 },
    { file: 'f.ts', name: 'b', line: 2 },
  ]
  const result = applyAllowList(orphans, [
    { file: 'f.ts', name: 'a', reason: 'kept for the next step' },
    { file: 'f.ts', name: 'gone', reason: 'was used once' },
    { file: 'g.ts', name: 'c', reason: ' ' },
  ])
  assert.deepEqual(result.fresh.map((item) => item.name), ['b'])
  assert.deepEqual(result.allowed.map((item) => item.name), ['a'])
  assert.deepEqual(result.stale.map((item) => item.name), ['gone', 'c'])
  assert.deepEqual(result.unreasoned.map((item) => item.name), ['c'])
})

test('mentions reads identifiers, not properties or parts of names', () => {
  assert.equal(mentions('foo(); a.foo; foobar; $foo; foo', 'foo'), 2)
})

test('codeOnly blanks comments, string and template text and regular expressions, and keeps the code inside ${…}', () => {
  const code = codeOnly("a // foo\n/* foo */ b 'foo' \"foo\" `foo ${bar} foo` x = /foo['\"]/g; c / d")
  assert.equal(mentions(code, 'foo'), 0)
  assert.equal(mentions(code, 'bar'), 1)
  assert.match(code, /c \/ d/)
  assert.equal(mentions(codeOnly("const url = 'http://x' // foo\nnext"), 'next'), 1)
})

test('a name its own file writes only in a string or a comment is dead, not local', () => {
  assert.deepEqual(
    orphansOf({
      [`${LIB}/keys.ts`]: "export const KEY = 1\nexport const ALSO = 2\nconst label = 'KEY'\n// ALSO\nexport const used = 3\n",
      'apps/web/src/app/main.tsx': "import { used } from '@/shared/lib/keys'\n",
    }),
    ['keys.ts#KEY', 'keys.ts#ALSO'],
  )
})

test('variableNames reads every declarator and every binding of a pattern, not a comma of a type or a value', () => {
  const at = (text) => variableNames(text, text.indexOf('const ') + 'const '.length)
  assert.deepEqual(at('export const a = 1, b = 2\nconst c = 3'), ['a', 'b'])
  assert.deepEqual(at('export const { d, e: f, g = 1, ...h } = source()'), ['d', 'f', 'g', 'h'])
  assert.deepEqual(at('export const [i, , j] = pair'), ['i', 'j'])
  assert.deepEqual(at('export const k: Record<string, number> = {\n  x: 1,\n  y: [2, 3],\n}\nexport const l = 4'), ['k'])
  assert.deepEqual(at('export const m = (n: number, o: number) => n + o'), ['m'])
})

test('each name of a multi-declarator or destructuring export is checked on its own', () => {
  assert.deepEqual(
    orphansOf({
      [`${LIB}/many.ts`]: 'export const a = 1, b = 2\nexport const { c, d: e } = make()\n',
      'apps/web/src/app/main.tsx': "import { a, e } from '@/shared/lib/many'\n",
    }),
    ['many.ts#b', 'many.ts#c'],
  )
})

test('a barrel that imports a name and exports it again hands it on, like export { a } from', () => {
  const files = {
    'apps/web/src/shared/ui/badge.tsx': 'export function Badge() {}\nexport const BADGE_SIZE = 1\n',
    'apps/web/src/shared/ui/index.ts': "import { Badge, BADGE_SIZE } from './badge'\nexport { Badge, BADGE_SIZE as SIZE }\n",
    'apps/web/src/app/main.tsx': "import { Badge } from '@/shared/ui'\n",
  }
  assert.deepEqual(orphansOf(files), ['badge.tsx#BADGE_SIZE'])
  const module = readModule(files['apps/web/src/shared/ui/index.ts'])
  assert.deepEqual(module.uses.map((use) => use.names), [[]])
  assert.deepEqual(module.reexports.map((item) => `${item.imported}>${item.exported}`), ['Badge>Badge', 'BADGE_SIZE>SIZE'])
})

test('a barrel that also uses the name it exports again keeps that use', () => {
  const module = readModule("import { a } from './a'\nexport { a }\nconsole.log(a)\n")
  assert.deepEqual(module.uses.map((use) => use.names), [['a']])
})

test('featureStars lists export * in a feature index only', () => {
  const files = new Map([
    ['apps/web/src/features/decks/index.ts', "export { a } from './a'\nexport * from './domain/deck'\n"],
    ['apps/web/src/shared/ui/index.ts', "export * from './badge'\n"],
  ])
  assert.deepEqual(featureStars(files), [{ file: 'apps/web/src/features/decks/index.ts', line: 2 }])
})

/** A checkout holding `files`; returns its root. */
function checkout(files) {
  const root = mkdtempSync(join(tmpdir(), 'orphan-exports-'))
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  return root
}

const run = (root, ...argv) => spawnSync(process.execPath, [SCRIPT, '--root', root, ...argv], { encoding: 'utf8' })

test('--check exits 1 on a dead export outside the allow list, an allow entry without a reason or no longer needed, and export * in a feature index', () => {
  const files = {
    'apps/web/package.json': '{}',
    [`${LIB}/a.ts`]: 'export const dead = 1\nexport const LOCAL = 2\nexport const live = LOCAL\n',
    'apps/web/src/app/main.tsx': "import { live } from '@/shared/lib/a'\n",
  }
  const root = checkout(files)
  try {
    const fresh = run(root, '--check')
    assert.equal(fresh.status, 1)
    assert.match(fresh.stdout, /shared\/lib\/a\.ts:1 {2}dead/)
    assert.match(fresh.stdout, /used only inside its own file \(and by tests\): 1/)

    mkdirSync(join(root, 'scripts'), { recursive: true })
    writeFileSync(join(root, 'scripts/orphan-exports-allow.mjs'), `export const ALLOW = ${JSON.stringify([{ file: `${LIB}/a.ts`, name: 'dead', reason: 'kept for 24.9' }])}\n`)
    assert.equal(run(root, '--check').status, 0)
    assert.equal(run(root).status, 0)

    writeFileSync(join(root, 'scripts/orphan-exports-allow.mjs'), `export const ALLOW = ${JSON.stringify([{ file: `${LIB}/a.ts`, name: 'dead' }])}\n`)
    const unreasoned = run(root, '--check')
    assert.equal(unreasoned.status, 1)
    assert.match(unreasoned.stdout, /without a reason/)
    assert.match(run(root, '--internal').stdout, /a\.ts:2 {2}LOCAL/)

    writeFileSync(join(root, 'scripts/orphan-exports-allow.mjs'), `export const ALLOW = ${JSON.stringify([
      { file: `${LIB}/a.ts`, name: 'dead', reason: 'kept for 24.9' },
      { file: `${LIB}/a.ts`, name: 'gone', reason: 'was dead once' },
    ])}\n`)
    const stale = run(root, '--check')
    assert.equal(stale.status, 1)
    assert.match(stale.stdout, /no longer needed \(1\)[^\n]*remove the entry[\s\S]*a\.ts {2}gone/)

    writeFileSync(join(root, 'scripts/orphan-exports-allow.mjs'), `export const ALLOW = ${JSON.stringify([{ file: `${LIB}/a.ts`, name: 'dead', reason: 'kept for 24.9' }])}\n`)
    mkdirSync(join(root, 'apps/web/src/features/decks'), { recursive: true })
    writeFileSync(join(root, 'apps/web/src/features/decks/index.ts'), "export * from '@/shared/lib/a'\n")
    const star = run(root, '--check')
    assert.equal(star.status, 1)
    assert.match(star.stdout, /export \* in a feature index \(1\)[\s\S]*features\/decks\/index\.ts:1/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
