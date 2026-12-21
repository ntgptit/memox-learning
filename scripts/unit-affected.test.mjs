import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { ALWAYS, buildWebVitestStep, narrowBySymbols, planUnitTests } from './unit-affected.mjs'

const web = resolve(dirname(fileURLToPath(import.meta.url)), '../apps/web')

test('source files are followed through the import graph', () => {
  const plan = planUnitTests({ changedFiles: ['apps/web/src/shared/lib/dates.ts', 'docs/plans/wbs.md', 'apps/web/e2e/support.ts'] })
  assert.deepEqual(plan, { full: false, reason: '', related: ['apps/web/src/shared/lib/dates.ts'] })
})

test('a deleted file is not passed on', () => {
  const plan = planUnitTests({ changedFiles: ['apps/web/src/gone.ts', 'apps/web/src/kept.ts'], exists: (file) => !file.endsWith('gone.ts') })
  assert.deepEqual(plan.related, ['apps/web/src/kept.ts'])
})

test('configuration never runs the whole suite: only the files of apps/web/src and apps/web/tests are looked at', () => {
  const files = ['pnpm-lock.yaml', 'package.json', 'apps/web/package.json', 'apps/web/vite.config.ts', 'apps/web/tsconfig.app.json', 'apps/web/.env.local', 'apps/web/src/main.tsx']
  assert.deepEqual(planUnitTests({ changedFiles: files }), { full: false, reason: '', related: ['apps/web/src/main.tsx'] })
})

test('test helpers and setup are followed through the import graph, not a full run', () => {
  const plan = planUnitTests({ changedFiles: ['apps/web/tests/deck-actions.ts', 'apps/web/tests/setup.ts'] })
  assert.deepEqual(plan, { full: false, reason: '', related: ['apps/web/tests/deck-actions.ts', 'apps/web/tests/setup.ts'] })
})

test('nothing in apps/web selects no related file', () => {
  assert.deepEqual(planUnitTests({ changedFiles: ['supabase/migrations/x.sql', 'docs/plans/wbs.md'] }).related, [])
})

// Tests are picked by export name (scripts/symbol-impact.mjs); what cannot be read that way is still followed by import.
const W = 'apps/web/src'
const sources = new Map([
  [`${W}/shared/ui/index.ts`, "export { Callout } from './callout'\nexport { Badge } from './badge'\n"],
  [`${W}/shared/ui/callout.tsx`, 'export function Callout() {\n  return 1\n}\n'],
  [`${W}/shared/ui/badge.tsx`, 'export function Badge() {\n  return 2\n}\n'],
  [`${W}/features/home/ui/panel.tsx`, "import { Callout } from '@/shared/ui'\nexport const Panel = () => Callout()\n"],
  [`${W}/features/home/ui/panel.test.tsx`, "import { Panel } from './panel'\n"],
  [`${W}/features/decks/deck.test.tsx`, "import { Badge } from '@/shared/ui'\n"],
])
const change = (diff) => () => ({ source: sources.get(`${W}/shared/ui/callout.tsx`), diff })

test('a changed component runs the tests of the files that use it, not every test behind its barrel', () => {
  const plan = narrowBySymbols({ files: [`${W}/shared/ui/callout.tsx`, `${W}/shared/ui/index.ts`], readChange: (file) => ({ source: sources.get(file), diff: file.endsWith('index.ts') ? "@@ -1 +1 @@\n-export { Callout } from './callout'\n+export { Callout } from './callout'\n" : '@@ -2 +2 @@\n-  return 0\n+  return 1\n' }), sources })
  assert.deepEqual(plan.tests, ['src/features/home/ui/panel.test.tsx'])
  assert.deepEqual(plan.related, [])
})

test('changed tests run, stylesheets are followed by import, declaration files and type-only changes run nothing', () => {
  const plan = narrowBySymbols({
    files: [`${W}/a.test.ts`, `${W}/shared/styles/x.css`, `${W}/env.d.ts`, `${W}/shared/ui/callout.tsx`],
    readChange: () => ({ source: `export type Kind = 'a'\n${sources.get(`${W}/shared/ui/callout.tsx`)}`, diff: "@@ -0,0 +1 @@\n+export type Kind = 'a'\n" }),
    sources,
  })
  assert.deepEqual(plan.tests, ['src/a.test.ts'])
  assert.deepEqual(plan.related, ['src/shared/styles/x.css'])
})

test('a new file counts every export as changed', () => {
  const plan = narrowBySymbols({ files: [`${W}/shared/ui/callout.tsx`], readChange: change(null), sources })
  assert.deepEqual(plan.tests, ['src/features/home/ui/panel.test.tsx'])
})

test('a changed fixture runs the tests that name its file', () => {
  const withFixture = new Map([...sources, [`${W}/features/import/import.test.ts`, "readFileSync(join(dir, 'tests/fixtures', 'words.xls'))\n"]])
  const plan = narrowBySymbols({ files: ['apps/web/tests/fixtures/words.xls'], readChange: () => ({ source: '', diff: null }), sources: withFixture })
  assert.deepEqual(plan.tests, ['src/features/import/import.test.ts'])
  assert.deepEqual(plan.related, [])
})

test('a file whose exports cannot be listed is followed by import', () => {
  const plan = narrowBySymbols({ files: [`${W}/x.ts`], readChange: () => ({ source: "export * from './y'\n", diff: null }), sources })
  assert.deepEqual(plan.related, ['src/x.ts'])
})

// The message catalogue reaches every component test through tests/render.tsx: a changed id runs the tests of the files that use it.
const catalogue = new Map([
  [`${W}/l10n/messages/decks.ts`, "export const vi = {\n  'deck.title': 'Bộ thẻ',\n  'deck.empty': 'Trống',\n} as const\n"],
  [`${W}/l10n/messages.ts`, "import * as decks from './messages/decks'\nconst vi = Object.assign({}, decks.vi)\nexport const MESSAGES = { vi }\n"],
  [`${W}/l10n/messages.test.ts`, "import { MESSAGES } from './messages'\n"],
  ['apps/web/tests/render.tsx', "import { MESSAGES } from '@/l10n/messages'\nimport { Toaster } from '@/shared/ui/toaster'\nexport const renderWithIntl = () => [MESSAGES, Toaster]\n"],
  [`${W}/shared/ui/toaster.tsx`, "export const Toaster = ({ t }) => t('toast.close')\n"],
  [`${W}/features/decks/ui/deck-title.tsx`, "export const DeckTitle = ({ t }) => t('deck.title')\n"],
  [`${W}/features/decks/ui/deck-title.test.tsx`, "import { renderWithIntl } from '../../../../tests/render'\nimport { DeckTitle } from './deck-title'\n"],
  [`${W}/features/decks/ui/deck-empty.tsx`, "export const DeckEmpty = ({ t }) => t('deck.empty')\n"],
  [`${W}/features/decks/ui/deck-empty.test.tsx`, "import { renderWithIntl } from '../../../../tests/render'\nimport { DeckEmpty } from './deck-empty'\n"],
  [`${W}/features/decks/screens/decks-screen.tsx`, "import { DeckTitle } from '../ui/deck-title'\nexport const DecksScreen = () => DeckTitle()\n"],
  [`${W}/features/decks/screens/decks-screen.test.tsx`, "import { renderWithIntl } from '../../../../tests/render'\nimport { DecksScreen } from './decks-screen'\n"],
])
const areaChange = (diff) => (file) => ({ source: catalogue.get(file), diff })
const byName = (tests) => [...tests].sort()

test('a changed message id runs the tests of the files that use it, not every test behind tests/render.tsx', () => {
  const plan = narrowBySymbols({ files: [`${W}/l10n/messages/decks.ts`], readChange: areaChange("@@ -2 +2 @@\n-  'deck.title': 'Bo the',\n+  'deck.title': 'Bộ thẻ',\n"), sources: catalogue })
  assert.deepEqual(byName(plan.tests), ['src/features/decks/screens/decks-screen.test.tsx', 'src/features/decks/ui/deck-title.test.tsx', 'src/l10n/messages.test.ts'])
  assert.deepEqual(plan.related, [])
})

test('a message used by a file the render helper itself mounts still runs every test behind it', () => {
  const withToast = new Map([...catalogue, [`${W}/l10n/messages/decks.ts`, `${catalogue.get(`${W}/l10n/messages/decks.ts`).replace('} as const', "  'toast.close': 'Đóng',\n} as const")}`]])
  const plan = narrowBySymbols({ files: [`${W}/l10n/messages/decks.ts`], readChange: (file) => ({ source: withToast.get(file), diff: "@@ -3,0 +4 @@\n+  'toast.close': 'Đóng',\n" }), sources: withToast })
  assert.deepEqual(byName(plan.tests), ['src/features/decks/screens/decks-screen.test.tsx', 'src/features/decks/ui/deck-empty.test.tsx', 'src/features/decks/ui/deck-title.test.tsx', 'src/l10n/messages.test.ts'])
})

test('a change to an area file that is not an entry is followed by name, through tests/render.tsx, as before', () => {
  const plan = narrowBySymbols({ files: [`${W}/l10n/messages/decks.ts`], readChange: areaChange('@@ -4 +4 @@\n-}\n+} as const\n'), sources: catalogue })
  assert.deepEqual(byName(plan.tests), ['src/features/decks/screens/decks-screen.test.tsx', 'src/features/decks/ui/deck-empty.test.tsx', 'src/features/decks/ui/deck-title.test.tsx', 'src/l10n/messages.test.ts'])
})

test('a new area file is followed by name, as before', () => {
  const plan = narrowBySymbols({ files: [`${W}/l10n/messages/decks.ts`], readChange: areaChange(null), sources: catalogue })
  assert.equal(plan.tests.length, 4)
})

test('the tests that always run exist', () => {
  for (const file of ALWAYS) assert.ok(existsSync(resolve(web, file)), file)
})

// Guard of the pattern verification-scope-gap (defect 2026-11-25-ui-guards-caught-new-tsx-late): `vitest related` follows imports, so a test that reads
// a file with fs (a stylesheet, a .tsx, a .sql) is not run when only that file changes. Every such test must be in ALWAYS; a test that only reads
// tests/fixtures needs no entry (a change there runs everything). tests/system-role-permissions.ts reads the permission migrations, so a test that
// imports it counts as reading them.
function testFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : testFiles(path)
    return /\.test\.tsx?$/.test(entry.name) ? [path] : []
  })
}

test('every test that reads source files with fs is in ALWAYS', () => {
  const missing = []
  for (const file of testFiles(resolve(web, 'src'))) {
    const relative = file.slice(web.length + 1).replace(/\\/g, '/')
    const reads = readFileSync(file, 'utf8')
      .split('\n')
      .filter((line) => (/\b(readFileSync|readdirSync)\(/.test(line) && !/fixtures/.test(line)) || /tests\/system-role-permissions'/.test(line))
    if (reads.length > 0 && !ALWAYS.includes(relative)) missing.push(`${relative}: ${reads[0].trim().slice(0, 100)}`)
  }
  assert.deepEqual(missing, [])
})

test('buildWebVitestStep falls back to full web test on Windows when the command line would overflow cmd.exe', () => {
  const manyTests = Array.from({ length: 220 }, (_, i) => `src/features/sample/screens/long-feature-name-${i}.test.tsx`)
  const win = buildWebVitestStep({ narrowed: { tests: manyTests, related: [] }, tests: manyTests, platform: 'win32' })
  assert.deepEqual(win.args, ['--filter', '@memox/web', 'test'])
  const linux = buildWebVitestStep({ narrowed: { tests: manyTests, related: [] }, tests: manyTests, platform: 'linux' })
  assert.equal(linux.args[3], 'vitest')
  assert.equal(linux.args[4], 'run')
})
