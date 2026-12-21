import assert from 'node:assert/strict'
import { test } from 'node:test'

import { affectedExports, changedLines, moduleLinks, planSymbolImpact } from './symbol-impact.mjs'

const lib = `import { format } from 'date-fns/format'
import type { Card } from './types'

/** Shared helper. */
function clean(text: string) {
  return text.trim()
}

export function title(card: Card) {
  return clean(card.front)
}

export const subtitle = (card: Card) => card.back

export type Size = 'small' | 'large'

export function stamp(date: Date) {
  return format(date, 'yyyy')
}
`
const line = (text) => lib.split('\n').indexOf(text) + 1

test('a changed exported function changes only that export', () => {
  assert.deepEqual(affectedExports(lib, { lines: [{ line: line('  return format(date, \'yyyy\')'), text: 'x' }] }), ['stamp'])
})

test('a changed helper changes the exports that use it, in the same file', () => {
  assert.deepEqual(affectedExports(lib, { lines: [{ line: line('  return text.trim()'), text: 'x' }] }), ['title'])
})

test('types, type imports, comments and blank lines change nothing at runtime', () => {
  const lines = [
    { line: line("export type Size = 'small' | 'large'"), text: "export type Size = 'small'" },
    { line: line("import type { Card } from './types'"), text: "import type { Card } from './types'" },
    { line: line('/** Shared helper. */'), text: '/** Shared helper. */' },
    { line: line('export function title(card: Card) {'), text: '  // a note' },
  ]
  assert.deepEqual(affectedExports(lib, { lines }), [])
})

test('a changed value import, top-level statement or new file changes every export', () => {
  const all = ['title', 'subtitle', 'stamp']
  assert.deepEqual(affectedExports(lib, { lines: [{ line: 1, text: "import { format } from 'date-fns/format'" }] }).sort(), all.sort())
  assert.deepEqual(affectedExports(`${lib}register(title)\n`, { lines: [{ line: lib.split('\n').length, text: 'register(title)' }] }).sort(), all.sort())
  assert.deepEqual(affectedExports(lib, { all: true }).sort(), all.sort())
})

test('a file whose exports cannot be listed is unknown when all of them change', () => {
  assert.equal(affectedExports("export * from './a'\nexport const b = 1\n", { all: true }), null)
})

test('export default and renamed export lists keep their exported names', () => {
  assert.deepEqual(affectedExports('export default function Screen() {\n  return 1\n}\n', { all: true }), ['default'])
  assert.deepEqual(affectedExports('const a = 1\nexport { a as b }\n', { lines: [{ line: 1, text: 'const a = 2' }] }), ['b'])
})

test('changed lines carry the new line number, and a removal its position in the new file', () => {
  const diff = '@@ -3,2 +3,3 @@\n-old\n+new one\n+new two\n+new three\n@@ -10 +11,0 @@\n-gone\n'
  assert.deepEqual(changedLines(diff), [
    { line: 3, text: 'old' },
    { line: 3, text: 'new one' },
    { line: 4, text: 'new two' },
    { line: 5, text: 'new three' },
    { line: 11, text: 'gone' },
  ])
})

test('module links: named imports with aliases, re-exports, and whole-module uses', () => {
  const source = `import { a, b as c, type T } from '@/x'
import D, { e } from './y'
import * as NS from './z'
import type { Only } from './t'
import './side.css'
export { f, g as h, type U } from './f'
export * from './star'
const lazy = () => import('./lazy')
vi.mock('@/mocked')
`
  assert.deepEqual(moduleLinks(source), [
    { specifier: '@/x', kind: 'named', names: [{ imported: 'a', local: 'a' }, { imported: 'b', local: 'c' }] },
    { specifier: './y', kind: 'named', names: [{ imported: 'default', local: 'D' }, { imported: 'e', local: 'e' }] },
    { specifier: './z', kind: 'whole', names: [{ imported: '*', local: 'NS' }] },
    { specifier: './side.css', kind: 'whole', names: [] },
    { specifier: './f', kind: 'reexport', names: [{ imported: 'f', local: 'f' }, { imported: 'g', local: 'h' }] },
    { specifier: './star', kind: 'reexport-all', names: [] },
    { specifier: './lazy', kind: 'whole', names: [] },
    { specifier: '@/mocked', kind: 'whole', names: [] },
  ])
})

const W = 'apps/web/src'
const sources = new Map([
  [`${W}/shared/ui/index.ts`, "export { Callout } from './callout'\nexport { Badge } from './badge'\n"],
  [`${W}/shared/ui/callout.tsx`, 'export function Callout() {\n  return 1\n}\n'],
  [`${W}/shared/ui/badge.tsx`, 'export function Badge() {\n  return 2\n}\n'],
  [`${W}/shared/ui/callout.test.tsx`, "import { Callout } from './callout'\n"],
  [`${W}/features/home/ui/panel.tsx`, "import { Callout, Badge } from '@/shared/ui'\nexport function Panel() {\n  return Callout()\n}\nexport function Other() {\n  return Badge()\n}\n"],
  [`${W}/features/home/ui/panel.test.tsx`, "import { Panel } from './panel'\n"],
  [`${W}/features/home/ui/other.test.tsx`, "import { Other } from './panel'\n"],
  [`${W}/features/decks/screens/deck.tsx`, "import { Badge } from '@/shared/ui'\nexport function Deck() {\n  return Badge()\n}\n"],
  [`${W}/features/decks/screens/deck.test.tsx`, "import { Deck } from './deck'\n"],
  [`${W}/features/home/index.ts`, "export * from './ui/panel'\n"],
  [`${W}/app/home-route.tsx`, "import { Panel } from '@/features/home'\nexport const Route = Panel\n"],
  [`${W}/app/home-route.test.tsx`, "import { Route } from './home-route'\n"],
  [`${W}/app/mocks.test.tsx`, "vi.mock('@/shared/ui/callout')\n"],
])

test('a changed component reaches, through the barrel, only the tests behind the files that use it', () => {
  const plan = planSymbolImpact({ changed: [{ file: `${W}/shared/ui/callout.tsx`, names: ['Callout'] }], sources })
  assert.deepEqual(plan.tests.sort(), [`${W}/app/home-route.test.tsx`, `${W}/app/mocks.test.tsx`, `${W}/features/home/ui/panel.test.tsx`, `${W}/shared/ui/callout.test.tsx`])
  assert.deepEqual(plan.fallback, [])
})

test('a file whose affected exports cannot be told is followed by module instead', () => {
  const withStar = new Map(sources)
  withStar.set(`${W}/features/home/ui/panel.tsx`, `${sources.get(`${W}/features/home/ui/panel.tsx`)}export * from './more'\n`)
  const plan = planSymbolImpact({ changed: [{ file: `${W}/shared/ui/callout.tsx`, names: null }], sources: withStar })
  assert.deepEqual(plan.fallback, [`${W}/shared/ui/callout.tsx`])
})

test('a file in stopAt passes nothing on: the walk ends there', () => {
  const graph = new Map([
    [`${W}/a.ts`, 'export const a = 1\n'],
    [`${W}/hub.ts`, "import { a } from './a'\nexport const hub = a\n"],
    [`${W}/hub.test.ts`, "import { hub } from './hub'\n"],
    [`${W}/a.test.ts`, "import { a } from './a'\n"],
  ])
  const changed = [{ file: `${W}/a.ts`, names: ['a'] }]
  assert.deepEqual(planSymbolImpact({ changed, sources: graph }).tests.sort(), [`${W}/a.test.ts`, `${W}/hub.test.ts`])
  assert.deepEqual(planSymbolImpact({ changed, sources: graph, stopAt: new Set([`${W}/hub.ts`]) }).tests, [`${W}/a.test.ts`])
})
