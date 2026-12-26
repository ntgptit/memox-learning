import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { RULES, checkStructure, compareToBaseline, valueImports } from './check-structure.mjs'

const run = (files) => checkStructure(Object.keys(files), (path) => files[path] ?? '')
const rules = (files) => run(files).map(({ rule }) => rule)
const lines = (count) => 'const a = 1\n'.repeat(count)

test('a clean layout has no violation', () => {
  const files = {
    'main.tsx': '',
    'features/decks/index.ts': '',
    'features/decks/domain/deck-rules.ts': 'export const x = 1',
    'features/decks/domain/deck-rules.test.ts': '',
    'features/decks/ui/deck-card.tsx': "import { cn } from '@/shared/lib/utils'",
    'shared/lib/utils.ts': '',
    'routes/_app/study.tsx': '',
  }
  assert.deepEqual(run(files), [])
})

test('S1: unknown top-level folder or root file', () => {
  assert.deepEqual(rules({ 'utils/a.ts': '', 'stray.ts': '' }), ['S1', 'S1'])
})

test('S1: the Astryx theme folder and module are gone (M24, ADR 0006): src/themes/ and astryx-themes.ts are not allowed', () => {
  assert.deepEqual(rules({ 'themes/studybloom/studybloomTheme.ts': '' }), ['S1'])
  assert.deepEqual(rules({ 'astryx-themes.ts': '' }), ['S1'])
})

test('S1, H1: components/ui holds the shadcn controls; nothing else under components/', () => {
  assert.deepEqual(rules({ 'components/ui/button.tsx': 'export const Button = 1', 'components/ui/dropdown-menu.tsx': 'export const Menu = 1' }), [])
  assert.deepEqual(rules({ 'components/forms/field.tsx': '' }), ['H1'])
})

test('S1: agent guidance files (AGENTS.md, CLAUDE.md) are allowed at the root of src, as at a feature root (F2)', () => {
  assert.deepEqual(rules({ 'AGENTS.md': '', 'CLAUDE.md': '' }), [])
  assert.deepEqual(rules({ 'README.md': '' }), ['S1'])
})

test('F1/F2/F3: feature layout', () => {
  assert.deepEqual(rules({ 'features/a/index.ts': '', 'features/a/lib/x.ts': '' }), ['F1'])
  assert.deepEqual(rules({ 'features/a/index.ts': '', 'features/a/helper.ts': '' }), ['F2'])
  assert.deepEqual(rules({ 'features/a/ui/x.tsx': '' }), ['F3'])
})

test('H1: unknown child of shared', () => {
  assert.deepEqual(rules({ 'shared/misc/x.ts': '' }), ['H1'])
})

test('N1: kebab-case; routes and generated files are exempt', () => {
  assert.deepEqual(rules({ 'shared/lib/myHelper.ts': '' }), ['N1'])
  assert.deepEqual(rules({ 'shared/lib/My_Folder/x.ts': '' }), ['N1'])
  assert.deepEqual(rules({ 'routes/_app/$deckId.tsx': '', 'app/routeTree.gen.ts': '' }), [])
})

// ADR-0014: the look of a book lives in packages/ebook-templates; the series guard there cannot see apps/web.
test('BK1: the web app never selects one ebook', () => {
  const bk1 = (files) => rules(files).filter((rule) => rule === 'BK1')
  assert.deepEqual(bk1({ 'index.css': '[data-ebook-root][data-book="korean-general/book-7"] .eb-page { padding: 0; }' }), ['BK1'])
  assert.deepEqual(bk1({ 'features/a/index.ts': '', 'features/a/ui/reader.css': "[data-book^='korean-general/'] .eb-page { padding: 0; }" }), ['BK1'])
  assert.deepEqual(bk1({ 'features/a/index.ts': '', 'features/a/ui/reader.tsx': "const own = root.querySelector('[data-book$=\"-7\"]')" }), ['BK1'])
  assert.deepEqual(bk1({ 'index.css': '[data-ebook-root][data-book] .eb-page { padding: 0; }' }), [])
  assert.deepEqual(bk1({ 'features/a/index.ts': '', 'features/a/ui/reader.tsx': '', 'features/a/ui/reader.test.tsx': "root.querySelector('[data-book=\"x/y\"]')" }), [])
})

test('BK1 takes no baseline: a listed path is still a new violation', () => {
  const result = compareToBaseline([{ rule: 'BK1', path: 'index.css' }, { rule: 'L1', path: 'a.ts' }], { BK1: ['index.css'], L1: ['a.ts'] })
  assert.deepEqual(result.fresh, [{ rule: 'BK1', path: 'index.css' }])
  assert.equal(result.grandfathered, 1)
})

test('D1: domain has no React', () => {
  assert.deepEqual(rules({ 'features/a/index.ts': '', 'features/a/domain/x.ts': "import { useState } from 'react'" }), ['D1'])
  assert.deepEqual(rules({ 'features/a/index.ts': '', 'features/a/domain/x.tsx': '' }), ['D1'])
})

// Defect 2026-12-12-check-structure-duplicate-d1-rule-key: the routine rule once shared the key D1, and the later key overwrote the message.
test('D1: a domain violation explains the domain rule, not the routine rule', () => {
  const [violation] = run({ 'features/a/index.ts': '', 'features/a/domain/x.tsx': '' })
  assert.equal(violation.rule, 'D1')
  assert.match(violation.message, /^domain\/ is plain TypeScript/)
})

test('RULES: every rule code is written once in the source (a repeated key in an object literal silently replaces the first)', () => {
  const source = readFileSync(new URL('./check-structure.mjs', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
  const block = /export const RULES = \{\n([\s\S]*?)\n\}/.exec(source)[1]
  const codes = [...block.matchAll(/^\s+([A-Z]+\d+):/gm)].map((match) => match[1])
  assert.deepEqual(codes.filter((code, index) => codes.indexOf(code) !== index), [])
  assert.equal(codes.length, Object.keys(RULES).length)
})

test('I1: layer direction', () => {
  assert.deepEqual(rules({ 'shared/lib/x.ts': "import { a } from '@/features/decks'" }), ['I1'])
  assert.deepEqual(rules({ 'features/a/index.ts': '', 'features/a/data/x.ts': "import { a } from '@/app/router'" }), ['I1'])
  assert.deepEqual(rules({ 'infrastructure/supabase/x.ts': "import { a } from '@/shared/lib/utils'", 'shared/lib/utils.ts': '' }), [])
})

test('T1: a test beside its subject; contract tests exempt', () => {
  assert.deepEqual(rules({ 'shared/lib/a.test.ts': '' }), ['T1'])
  assert.deepEqual(rules({ 'shared/lib/a.ts': '', 'shared/lib/a.test.ts': '' }), [])
  assert.deepEqual(rules({ 'shared/lib/rules.contract.test.ts': '' }), [])
})

test('L1: size limit counts logic lines only; tests and l10n messages exempt', () => {
  assert.deepEqual(rules({ 'shared/lib/big.ts': lines(301) }), ['L1'])
  assert.deepEqual(rules({ 'shared/lib/ok.ts': `${lines(300)}\n\n\n` }), [])
  assert.deepEqual(rules({ 'l10n/messages/vi.ts': lines(500) }), [])
})

test('L1: comments and import statements do not count', () => {
  const noise = [
    "import { a } from './a'",
    'import {',
    '  b,',
    '  c,',
    "} from './bc'",
    "import type { T } from './t'",
    "import './side.css'",
    '// a line comment',
    '/**',
    ' * A doc comment',
    ' */',
    '/* one-line block */',
  ].join('\n')
  assert.deepEqual(rules({ 'shared/lib/ok.ts': `${noise}\n${lines(300)}` }), [])
  // A dynamic import is code, and so is a line that only ends with a comment.
  assert.deepEqual(rules({ 'shared/lib/big.ts': `const x = import('./x')\n${lines(299)}\nconst y = 1 // note` }), ['L1'])
})

test('baseline: new violations fail, fixed entries are reported, known ones pass', () => {
  const violations = [{ rule: 'L1', path: 'a.ts', message: '' }, { rule: 'T1', path: 'b.test.ts', message: '' }]
  const result = compareToBaseline(violations, { L1: ['a.ts', 'gone.ts'] })
  assert.deepEqual(result.fresh.map((v) => v.path), ['b.test.ts'])
  assert.deepEqual(result.fixed, [{ rule: 'L1', path: 'gone.ts' }])
  assert.equal(result.grandfathered, 1)
})

import { checkRepoFiles } from './check-structure.mjs'

const repo = (files) => checkRepoFiles(Object.keys(files), (path) => files[path] ?? '').map(({ rule }) => rule)
const routine = (schema, name, domain = 'decks') => `create or replace function ${schema}.${name}() returns void as $$ $$;\ncomment on function ${schema}.${name}() is $c$\ndomain: ${domain}\n$c$;\n`

test('M1/M2: migration names', () => {
  assert.deepEqual(repo({ 'supabase/migrations/20261120102400_create_decks_table.sql': '' }), [])
  assert.deepEqual(repo({ 'supabase/migrations/notes.sql': '' }), ['M1'])
  assert.deepEqual(repo({ 'supabase/migrations/20261120102400_fix_decks.sql': '' }), ['M1'])
  assert.deepEqual(repo({ 'supabase/migrations/20261120102400_create_a.sql': '', 'supabase/migrations/20261120102400_create_b.sql': '' }), ['M2'])
})

test('R1-R6: routine files', () => {
  const ok = 'supabase/schemas/public/functions/decks/fc_decks_list_deck.sql'
  assert.deepEqual(repo({ [ok]: routine('public', 'fc_decks_list_deck') }), [])
  assert.deepEqual(repo({ 'supabase/schemas/public/decks/fc_decks_list_deck.sql': '' }), ['R1'])
  assert.deepEqual(repo({ 'supabase/schemas/public/functions/decks/list_deck.sql': routine('public', 'list_deck') }), ['R2'])
  assert.deepEqual(repo({ 'supabase/schemas/public/functions/cards/fc_decks_list_deck.sql': routine('public', 'fc_decks_list_deck', 'cards') }), ['R3'])
  assert.deepEqual(repo({ [ok]: routine('public', 'fc_decks_other_deck') }), ['R5'])
  assert.deepEqual(repo({ [ok]: 'create function public.fc_decks_list_deck() returns void as $$ $$;' }), ['R6'])
  assert.deepEqual(repo({ 'supabase/schemas/README.md': '| `cards` | x |\n', [ok]: routine('public', 'fc_decks_list_deck') }), ['R4'])
  const [misplaced] = checkRepoFiles(['supabase/schemas/public/decks/fc_decks_list_deck.sql'], () => '')
  assert.match(misplaced.message, /^A routine file is supabase\/schemas/)
})

test('T2/X1-X3/P1/Q1: tests, Edge Functions, PowerSync, scripts', () => {
  assert.deepEqual(repo({ 'supabase/tests/database/decks.test.sql': '', 'supabase/tests/sql/decks.test.sql': '' }), [])
  assert.deepEqual(repo({ 'supabase/tests/decks.sql': '' }), ['T2'])
  assert.deepEqual(repo({ 'supabase/functions/media/index.ts': '', 'supabase/functions/media/core/my-rules.ts': '' }), [])
  assert.deepEqual(repo({ 'supabase/functions/Media/index.ts': '' }), ['X1'])
  assert.deepEqual(repo({ 'supabase/functions/media/myFile.ts': '', 'supabase/functions/media/index.ts': '' }), ['X2'])
  assert.deepEqual(repo({ 'supabase/functions/media/core/a.ts': '' }), ['X3'])
  assert.deepEqual(repo({ 'powersync/sync-config.yaml': '', 'powersync/sync-rules.yaml': '' }), ['P1'])
  assert.deepEqual(repo({ 'scripts/my_script.mjs': '' }), ['Q1'])
  assert.deepEqual(repo({ 'scripts/a.test.mjs': '' }), ['Q1'])
})

test('G1-G4: docs names', () => {
  assert.deepEqual(repo({ 'docs/product/business-rules.md': '', 'docs/README.md': '', 'docs/_generated/screen-registry.md': '' }), [])
  assert.deepEqual(repo({ 'docs/archive/ui-redesign/explorations/home/DECISION.md': '', 'docs/archive/ui-redesign/explorations/home/m1-concept.md': '' }), [])
  assert.deepEqual(repo({ 'docs/product/BUSINESS_RULES.md': '' }), ['G1'])
  assert.deepEqual(repo({ 'docs/Product/business-rules.md': '' }), ['G1'])
  assert.deepEqual(repo({ 'docs/product/home-brief-round2.md': '' }), ['G2'])
  assert.deepEqual(repo({ 'docs/product/notes.md': '' }), ['G2'])
  assert.deepEqual(repo({ 'docs/wbs.md': '' }), ['G3'])
  assert.deepEqual(repo({ 'docs/architecture/decisions/0001-a.md': '', 'docs/architecture/decisions/0002-b.md': '' }), [])
  assert.deepEqual(repo({ 'docs/architecture/decisions/csv.md': '' }), ['G4'])
  assert.deepEqual(repo({ 'docs/architecture/decisions/0001-a.md': '', 'docs/architecture/decisions/0001-b.md': '' }), ['G4'])
})

// QĐ-7 of docs/plans/2026-12-12-remediation-roadmap.md; defect 2026-12-12-stale-shots-in-repo-read-as-current.
test('G5: a raster image under docs/ sits in ui-exemplars/ or in a <round>/shots/ folder whose README names the commit and the date', () => {
  const readme = 'Ảnh chụp ở `main` `9281ae46`, ngày 2026-12-12.'
  const g5 = (files) => checkRepoFiles(Object.keys(files), (path) => files[path] ?? '').filter(({ rule }) => rule === 'G5')
  assert.deepEqual(repo({ 'docs/process/ui-exemplars/client/shots/s05.png': '', 'docs/process/ui-exemplars/start/a.jpg': '' }), [])
  assert.deepEqual(repo({ 'docs/process/m26/shots/26-05/README.md': readme, 'docs/process/m26/shots/26-05/after.png': '' }), [])
  assert.deepEqual(repo({ 'docs/process/m26/shots/README.md': readme, 'docs/process/m26/shots/26-09/after.png': '' }), [])
  assert.deepEqual(repo({ 'docs/process/audit-2026-12-12/README.md': readme, 'docs/process/audit-2026-12-12/shots/a.png': '' }), [])
  assert.deepEqual(repo({ 'docs/process/m24-2-shots/x.png': '' }), ['G5'])
  assert.deepEqual(repo({ 'docs/archive/ui-redesign/explorations/home/a.webp': '' }), ['G5'])
  assert.deepEqual(repo({ 'docs/product/a.jpeg': '', 'docs/runbooks/b.GIF': '' }), ['G5', 'G5'])
  assert.deepEqual(repo({ 'docs/process/shots/a.png': '' }), ['G5'])
  assert.deepEqual(repo({ 'docs/process/m26/a.png': '', 'docs/process/m26/README.md': readme }), ['G5'])
  assert.deepEqual(repo({ 'docs/process/m26/shots/26-09/after.png': '' }), ['G5'])
  assert.match(g5({ 'docs/process/m26/shots/26-09/after.png': '' })[0].message, /no README\.md/)
  const vague = g5({ 'docs/process/m26/shots/README.md': 'Ảnh trước và sau.', 'docs/process/m26/shots/a.png': '' })
  assert.equal(vague.length, 1)
  assert.match(vague[0].message, /commit and the date/)
  assert.deepEqual(repo({ 'docs/process/m26/shots/README.md': 'Ngày 2026-12-12, không ghi commit.', 'docs/process/m26/shots/a.png': '' }), ['G5'])
  assert.deepEqual(repo({ 'docs/process/m26/shots/README.md': 'Ở `9281ae46`, không ghi ngày.', 'docs/process/m26/shots/a.png': '' }), ['G5'])
  assert.deepEqual(repo({ 'docs/process/m26/shots/README.md': 'Ở deadbeef, 2026-12-12.', 'docs/process/m26/shots/a.png': '' }), ['G5'])
  const withReadme = (text) => repo({ 'docs/process/m26/shots/README.md': text, 'docs/process/m26/shots/a.png': '' })
  assert.deepEqual(withReadme('Ngày 2026-12-12. Lệnh: pnpm verify:screen --route /decks/00000000-0000-4000-8000-00000000d010 --seed tree'), ['G5'])
  assert.deepEqual(withReadme('Ngày 2026-12-12, id 0f8fad5b-d9cb-469f-a165-70867728950e.'), ['G5'])
  assert.deepEqual(withReadme('Ngày 2026-12-12, commit 20261212.'), ['G5'])
  assert.deepEqual(withReadme('Ngày 2026-12-12, commit facade.'), ['G5'])
  assert.deepEqual(withReadme('Ngày 2026-12-12, commit 9281AE46.'), ['G5'])
  assert.deepEqual(withReadme('Ngày 2026-12-12, nhánh m26/26-03-dialogs.'), ['G5'])
  assert.deepEqual(withReadme('Ngày 12/12/2026, commit `9281ae46`.'), ['G5'])
  assert.deepEqual(withReadme('Ngày 2026-12-12, gốc `main` 3c8a8e5d, bằng chứng.'), [])
  assert.deepEqual(withReadme('2026-12-12 ở 9281ae4.'), [])
  assert.deepEqual(withReadme('2026-12-12 ở commit 1a7185fb0c3e2d4b5a6978877665544332211aab.'), [])
  assert.deepEqual(repo({ 'docs/process/m26/shots/a.svg': '', 'docs/process/m26/a.svg': '', 'docs/architecture/x.svg': '' }), [])
  assert.deepEqual(repo({ 'apps/web/public/x.png': '', 'docs/process/m26/shots/README.md': readme }), [])
})

test('valueImports: a type import is not a dependency of the look', () => {
  const text = [
    "import type { Row } from '../data/rows'",
    "import { x } from '@/shared/lib/x'",
    "export type { Y } from './y'",
    "export { z } from './z'",
    "const lazy = () => import('./lazy')",
    "import './side-effect.css'",
  ].join('\n')
  assert.deepEqual(valueImports(text), ['@/shared/lib/x', './z', './lazy', './side-effect.css'])
})

// Defect 2026-12-12-check-structure-import-regex-spans-type-line: the import pattern once ran across a newline from a type declaration into the next import.
test('valueImports: a type declaration with no semicolon does not swallow the import below it', () => {
  assert.deepEqual(valueImports("export type N = 1\nimport { x } from 'y'"), ['y'])
  assert.deepEqual(valueImports("type N = 1\nimport { x } from 'y'"), ['y'])
  assert.deepEqual(valueImports("export type N = 1\nimport type { T } from 't'\nimport { x } from 'y'"), ['y'])
  assert.deepEqual(valueImports("import type {\n  A,\n  B,\n} from 'types'\nimport { x } from 'y'"), ['y'])
  assert.deepEqual(valueImports("import {\n  a,\n  b,\n} from 'multi'"), ['multi'])
  const base = { 'features/a/index.ts': '', 'components/ui/button.tsx': 'export const Button = 1' }
  assert.deepEqual(rules({ ...base, 'features/a/hooks/use-x.ts': "export type N = 1\nimport { Button } from '@/components/ui/button'" }), ['U2'])
})

test('U1: a view in ui/ reads nothing itself', () => {
  const base = { 'features/a/index.ts': '', 'features/a/data/rows.ts': 'export const rows = []', 'infrastructure/supabase/client.ts': '' }
  assert.deepEqual(rules({ ...base, 'features/a/ui/view.tsx': "import { rows } from '../data/rows'" }), ['U1'])
  assert.deepEqual(rules({ ...base, 'features/a/ui/view.tsx': "import { client } from '@/infrastructure/supabase/client'" }), ['U1'])
  assert.deepEqual(rules({ ...base, 'features/a/ui/view.tsx': "import { useNavigate } from '@tanstack/react-router'" }), ['U1'])
  assert.deepEqual(rules({ ...base, 'features/a/ui/view.tsx': "import type { Row } from '../data/rows'\nimport { Button } from '@/components/ui/button'" }), [])
})

test('F1: there is no components/ folder in a feature', () => {
  assert.deepEqual(rules({ 'features/a/index.ts': '', 'features/a/components/card.tsx': '' }), ['F1'])
})

test('U3: ui/ only draws', () => {
  const base = { 'features/a/index.ts': '' }
  assert.deepEqual(rules({ ...base, 'features/a/ui/use-thing.ts': 'export const useThing = 1' }), [])
  assert.deepEqual(rules({ ...base, 'features/a/ui/home-model.ts': 'export const x = 1' }), ['U3'])
  assert.deepEqual(rules({ ...base, 'features/a/ui/home-types.ts': 'export interface P {}' }), [])
  assert.deepEqual(rules({ ...base, 'features/a/ui/a-icons.ts': "import { PlusIcon } from 'lucide-react'" }), [])
  assert.deepEqual(rules({ ...base, 'shared/ui/deck-cover.tsx': '', 'features/a/ui/a-map.ts': "import { DeckCover } from '@/shared/ui/deck-cover'\nexport const x = DeckCover" }), [])
  assert.deepEqual(rules({ ...base, 'features/a/ui/view.tsx': 'export const V = 1' }), [])
})

test('U4: ui/ does not import a value from hooks/ or screens/', () => {
  const base = { 'features/a/index.ts': '', 'features/a/hooks/use-x.ts': '' }
  assert.deepEqual(rules({ ...base, 'features/a/ui/view.tsx': "import { useX } from '../hooks/use-x'" }), ['U4'])
  assert.deepEqual(rules({ ...base, 'features/a/ui/view.tsx': "import type { X } from '../hooks/use-x'" }), [])
})

test('U2: the logic layers do not draw: no components/ui, shared/ui or icon import', () => {
  const base = { 'features/a/index.ts': '', 'components/ui/button.tsx': '', 'shared/ui/deck-cover.tsx': '', 'shared/ui/index.ts': '' }
  assert.deepEqual(rules({ ...base, 'features/a/screens/screen.tsx': "import { Button } from '@/components/ui/button'" }), ['U2'])
  assert.deepEqual(rules({ ...base, 'features/a/hooks/use-x.ts': "import { DeckCover } from '@/shared/ui/deck-cover'" }), ['U2'])
  assert.deepEqual(rules({ ...base, 'features/a/domain/x.ts': "import { DeckCover } from '../../../shared/ui'" }), ['U2'])
  assert.deepEqual(rules({ ...base, 'features/a/data/x.ts': "import { Button } from '@/components/ui/button'" }), ['U2'])
  assert.deepEqual(rules({ ...base, 'features/a/screens/screen.tsx': "import type { ButtonProps } from '@/components/ui/button'" }), [])
  assert.deepEqual(rules({ ...base, 'features/a/hooks/use-x.ts': "import { PlusIcon } from 'lucide-react'" }), ['U2'])
  assert.deepEqual(rules({ ...base, 'features/a/ui/view.tsx': "import { Button } from '@/components/ui/button'\nimport { PlusIcon } from 'lucide-react'" }), [])
  // The old icon package is no longer the look's icon set (it is gone, and SC29 of check-ui bans it).
  assert.deepEqual(rules({ ...base, 'features/a/hooks/use-x.ts': "import { PlusIcon } from '@heroicons/react/24/outline'" }), [])
  assert.deepEqual(rules({ ...base, 'features/a/hooks/use-x.ts': "import { useT } from '@/shared/hooks/use-t'" }), [])
})

test('I2: intra-feature dependency matrix', () => {
  const base = {
    'features/a/index.ts': '',
    'features/a/domain/model.ts': 'export const m = 1',
    'features/a/data/repo.ts': 'export const r = 1',
    'features/a/stores/state.ts': 'export const s = 1',
    'features/a/hooks/use-a.ts': 'export const h = 1',
    'features/a/ui/view.tsx': 'export const V = 1',
    'features/a/screens/page.tsx': 'export const P = 1',
    'infrastructure/supabase/client.ts': 'export const c = 1',
  }
  // Forbidden intra-feature imports
  assert.deepEqual(rules({ ...base, 'features/a/domain/bad.ts': "import { r } from '../data/repo'" }), ['I2'])
  assert.deepEqual(rules({ ...base, 'features/a/domain/bad.ts': "import { h } from '../hooks/use-a'" }), ['I2'])
  assert.deepEqual(rules({ ...base, 'features/a/domain/bad.ts': "import { V } from '../ui/view'" }), ['I2'])
  assert.deepEqual(rules({ ...base, 'features/a/domain/bad.ts': "import { c } from '@/infrastructure/supabase/client'" }), ['I2'])
  assert.deepEqual(rules({ ...base, 'features/a/domain/bad.ts': "import { createClient } from '@supabase/supabase-js'" }), ['I2'])
  assert.deepEqual(rules({ ...base, 'features/a/data/bad.ts': "import { s } from '../stores/state'" }), ['I2'])
  assert.deepEqual(rules({ ...base, 'features/a/data/bad.ts': "import { h } from '../hooks/use-a'" }), ['I2'])
  assert.deepEqual(rules({ ...base, 'features/a/data/bad.ts': "import { P } from '../screens/page'" }), ['I2'])
  assert.deepEqual(rules({ ...base, 'features/a/stores/bad.ts': "import { r } from '../data/repo'" }), ['I2'])
  assert.deepEqual(rules({ ...base, 'features/a/stores/bad.ts': "import { h } from '../hooks/use-a'" }), ['I2'])
  assert.deepEqual(rules({ ...base, 'features/a/hooks/use-bad.ts': "import { V } from '../ui/view'" }), ['I2'])
  assert.deepEqual(rules({ ...base, 'features/a/hooks/use-bad.ts': "import { P } from '../screens/page'" }), ['I2'])
  // Allowed intra-feature imports
  assert.deepEqual(rules({ ...base, 'features/a/data/ok.ts': "import { m } from '../domain/model'" }), [])
  assert.deepEqual(rules({ ...base, 'features/a/stores/ok.ts': "import { m } from '../domain/model'" }), [])
  assert.deepEqual(rules({ ...base, 'features/a/hooks/use-ok.ts': "import { m } from '../domain/model'\nimport { r } from '../data/repo'\nimport { s } from '../stores/state'" }), [])
  assert.deepEqual(rules({ ...base, 'features/a/ui/ok.tsx': "import { m } from '../domain/model'\nimport { s } from '../stores/state'" }), [])
  assert.deepEqual(rules({ ...base, 'features/a/screens/ok.tsx': "import { m } from '../domain/model'\nimport { r } from '../data/repo'\nimport { s } from '../stores/state'\nimport { h } from '../hooks/use-a'\nimport { V } from '../ui/view'" }), [])
})

// Defect 2026-12-12-m24-review-domain-type-import (CODE-004): a type is a dependency of domain/ too, so I2 reads `import type` as well.
test('I2: domain/ takes no type from a framework package or infrastructure/ either', () => {
  const base = { 'features/a/index.ts': '', 'infrastructure/supabase/client.ts': 'export type C = 1' }
  assert.deepEqual(rules({ ...base, 'features/a/domain/bad.ts': "import type { User } from '@supabase/supabase-js'" }), ['I2'])
  assert.deepEqual(rules({ ...base, 'features/a/domain/bad.ts': "import type { LinkProps } from '@tanstack/react-router'" }), ['I2'])
  assert.deepEqual(rules({ ...base, 'features/a/domain/bad.ts': "import type { AbstractPowerSyncDatabase } from '@powersync/web'" }), ['I2'])
  assert.deepEqual(rules({ ...base, 'features/a/domain/bad.ts': "export type { User } from '@supabase/supabase-js'" }), ['I2'])
  assert.deepEqual(rules({ ...base, 'features/a/domain/bad.ts': "import type { C } from '@/infrastructure/supabase/client'" }), ['I2'])
})

// Defect 2026-12-12-check-structure-domain-forbidden-misses-tanstack-packages: the rule once named one package of the TanStack family.
test('I2: domain/ imports no package of the TanStack family (router, router core, query), value or type', () => {
  const base = { 'features/a/index.ts': '' }
  for (const spec of ['@tanstack/router-core', '@tanstack/react-query', '@tanstack/query-core', '@tanstack/history', '@tanstack/react-router/ssr']) {
    assert.deepEqual(rules({ ...base, 'features/a/domain/bad.ts': `import type { X } from '${spec}'` }), ['I2'], spec)
    assert.deepEqual(rules({ ...base, 'features/a/domain/bad.ts': `import { x } from '${spec}'` }), ['I2'], spec)
  }
  assert.deepEqual(rules({ ...base, 'features/a/domain/ok.ts': "import { z } from 'zod'\nimport { addDays } from 'date-fns/addDays'" }), [])
  assert.deepEqual(rules({ ...base, 'features/a/domain/ok.ts': "import { x } from 'tanstack-like'" }), [])
})

test('U1: ui/ takes no value from the router or query packages of the TanStack family; the table package draws and stays allowed', () => {
  const base = { 'features/a/index.ts': '' }
  for (const spec of ['@tanstack/router-core', '@tanstack/react-query', '@tanstack/query-core', '@tanstack/history']) {
    assert.deepEqual(rules({ ...base, 'features/a/ui/view.tsx': `import { x } from '${spec}'` }), ['U1'], spec)
    assert.deepEqual(rules({ ...base, 'features/a/ui/view.tsx': `import type { X } from '${spec}'` }), [], spec)
  }
  assert.deepEqual(rules({ ...base, 'features/a/ui/table.tsx': "import { useReactTable } from '@tanstack/react-table'" }), [])
})

test('I2: domain/ takes no type from another layer of its feature either', () => {
  const base = {
    'features/a/index.ts': '',
    'features/a/data/repo.ts': 'export type R = 1',
    'features/a/hooks/use-x.ts': 'export type X = 1',
    'features/a/ui/view.tsx': 'export type V = 1',
  }
  assert.deepEqual(rules({ ...base, 'features/a/domain/bad.ts': "import type { R } from '../data/repo'" }), ['I2'])
  assert.deepEqual(rules({ ...base, 'features/a/domain/bad.ts': "import type { X } from '../hooks/use-x'" }), ['I2'])
  assert.deepEqual(rules({ ...base, 'features/a/domain/bad.ts': "import type { V } from '../ui/view'" }), ['I2'])
})

test('I2: the type exceptions of U1, U2 and U4 still hold', () => {
  const base = {
    'features/a/index.ts': '',
    'features/a/data/rows.ts': 'export type Row = 1',
    'features/a/hooks/use-x.ts': 'export type X = 1',
    'components/ui/button.tsx': 'export type ButtonProps = 1',
  }
  assert.deepEqual(rules({ ...base, 'features/a/ui/view.tsx': "import type { LinkProps } from '@tanstack/react-router'\nimport type { User } from '@supabase/supabase-js'\nimport type { Row } from '../data/rows'" }), [])
  assert.deepEqual(rules({ ...base, 'features/a/screens/screen.tsx': "import type { ButtonProps } from '@/components/ui/button'" }), [])
  assert.deepEqual(rules({ ...base, 'features/a/domain/x.ts': "import type { ButtonProps } from '@/components/ui/button'" }), [])
  assert.deepEqual(rules({ ...base, 'features/a/ui/view.tsx': "import type { X } from '../hooks/use-x'" }), [])
})

test('I2: outside domain/ the matrix still reads value imports only', () => {
  const base = { 'features/a/index.ts': '', 'features/a/ui/dialog.tsx': 'export type Info = 1', 'features/a/hooks/use-x.ts': 'export type X = 1' }
  assert.deepEqual(rules({ ...base, 'features/a/hooks/use-y.ts': "import type { Info } from '../ui/dialog'" }), [])
  assert.deepEqual(rules({ ...base, 'features/a/data/repo.ts': "import type { X } from '../hooks/use-x'" }), [])
})

test('I3: business modules must not import features/admin', () => {
  const base = {
    'features/admin/index.ts': 'export const nav = 1',
    'features/admin/domain/nav.ts': 'export const nav = 1',
    'features/accounts/index.ts': '',
    'app/admin/layout.tsx': "import { nav } from '@/features/admin'",
  }
  assert.deepEqual(rules(base), [])
  assert.deepEqual(rules({ ...base, 'features/accounts/screens/users-screen.tsx': "import { nav } from '@/features/admin'" }), ['I3'])
  assert.deepEqual(rules({ ...base, 'features/accounts/domain/x.ts': "import type { Nav } from '@/features/admin'" }), ['I3'])
  assert.deepEqual(rules({ ...base, 'features/admin/screens/dashboard-screen.tsx': "import { nav } from '../domain/nav'" }), [])
  // Every way of reaching features/admin counts: deep paths, relative paths, re-exports, dynamic and side-effect imports.
  assert.deepEqual(rules({ ...base, 'features/accounts/screens/a.tsx': "import { nav } from '@/features/admin/domain/nav'" }), ['I3'])
  assert.deepEqual(rules({ ...base, 'features/accounts/screens/b.tsx': "import { nav } from '../../admin'" }), ['I3'])
  assert.deepEqual(rules({ ...base, 'features/accounts/index.ts': "export { nav } from '@/features/admin'" }), ['I3'])
  assert.deepEqual(rules({ ...base, 'features/accounts/screens/c.tsx': "const admin = () => import('@/features/admin')" }), ['I3'])
  assert.deepEqual(rules({ ...base, 'features/accounts/screens/d.tsx': "import '@/features/admin'" }), ['I3'])
  // A feature whose name only starts with "admin" is not the admin module.
  assert.deepEqual(rules({ ...base, 'features/admin-tools/index.ts': 'export const t = 1', 'features/accounts/screens/e.tsx': "import { t } from '@/features/admin-tools'" }), [])
  // routes/ may compose admin screens too.
  assert.deepEqual(rules({ ...base, 'routes/_admin/admin/index.tsx': "import { nav } from '@/features/admin'" }), [])
})

test('SC2: @base-ui/react is imported only in components/ui', () => {
  const base = { 'features/a/index.ts': '' }
  assert.deepEqual(rules({ ...base, 'components/ui/button.tsx': 'import { Button as ButtonPrimitive } from "@base-ui/react/button"' }), [])
  assert.deepEqual(rules({ ...base, 'features/a/ui/view.tsx': "import { Dialog } from '@base-ui/react/dialog'" }), ['SC2'])
  assert.deepEqual(rules({ ...base, 'shared/ui/thing.tsx': "import { Toast } from '@base-ui/react'" }), ['SC2'])
  assert.deepEqual(rules({ ...base, 'app/layout/frame.tsx': "const toast = () => import('@base-ui/react/toast')" }), ['SC2'])
  assert.deepEqual(rules({ ...base, 'shared/ui/thing.tsx': "import { Button } from '@/components/ui/button'" }), [])
})

test('SC4: L1 skips the CLI code of components/ui; src/lib and src/hooks (made by shadcn init) stay out of src/', () => {
  const long = Array.from({ length: 320 }, (_, index) => `const line${index} = ${index}`).join('\n')
  assert.deepEqual(rules({ 'components/ui/sidebar.tsx': long }), [])
  assert.deepEqual(rules({ 'shared/ui/frame.tsx': long }), ['L1'])
  assert.deepEqual(rules({ 'lib/utils.ts': 'export { cn } from "cn"' }), ['S1'])
  assert.deepEqual(rules({ 'hooks/use-mobile.ts': 'export const x = 1' }), ['S1'])
  assert.deepEqual(rules({ 'components/blocks/x.tsx': 'export const x = 1' }), ['H1'])
})

test('SC4: class names merge only through the app cn (@/shared/lib/utils, which knows type-* and text-scaled-*), never the cn package the CLI writes', () => {
  assert.deepEqual(rules({ 'components/ui/button.tsx': 'import { cn } from "cn"' }), ['SC4'])
  assert.deepEqual(rules({ 'shared/ui/frame.tsx': "import { cn } from 'cn'" }), ['SC4'])
  assert.deepEqual(rules({ 'app/dev/x.tsx': "const m = () => import('cn')" }), ['SC4'])
  assert.deepEqual(rules({ 'components/ui/button.tsx': 'import { cn } from "@/shared/lib/utils"' }), [])
  assert.deepEqual(rules({ 'shared/ui/frame.tsx': "import { cnx } from 'cnx'" }), [])
})
