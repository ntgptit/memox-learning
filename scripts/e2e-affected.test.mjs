import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { BASE_CANDIDATES, changedDeclarations, FETCHED_BRANCHES, changedMessageTexts, fetchBases, findBase, globToRegExp, inspectKindOf, messageSegments, resolveBase, selectSpecs, specFragments } from './e2e-affected.mjs'

const e2eDir = resolve(dirname(fileURLToPath(import.meta.url)), '../apps/web/e2e')
const config = JSON.parse(readFileSync(resolve(e2eDir, 'affected.json'), 'utf8'))
const specFiles = readdirSync(e2eDir)
  .filter((name) => name.endsWith('.spec.ts'))
  .map((name) => `e2e/${name}`)
const select = (...changedFiles) => selectSpecs({ changedFiles, specFiles, config })

const SUPPORT = 'apps/web/e2e/support.ts'
const MESSAGES = 'apps/web/src/l10n/messages/decks.ts'

/** Zero-context diff of two sources, as `git diff -U0` prints it. */
function diffOf(oldSource, newSource) {
  const dir = mkdtempSync(join(tmpdir(), 'e2e-affected-'))
  try {
    writeFileSync(join(dir, 'old'), oldSource)
    writeFileSync(join(dir, 'new'), newSource)
    return spawnSync('git', ['diff', '--no-index', '-U0', join(dir, 'old'), join(dir, 'new')], { encoding: 'utf8' }).stdout
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

const change = (oldSource, newSource) => ({ diff: diffOf(oldSource, newSource), oldSource, newSource })

const HELPERS = `import { expect, type Page } from '@playwright/test'

const DAY = 1

function inner() {
  return DAY
}

/** Opens the page. */
export function outer(page: Page) {
  return inner()
}

export async function other(page: Page) {
  await page.getByRole('button', { name: 'Tạo bộ thẻ' }).click()
}
`

const MESSAGE_MODULE = `export const vi = {
  'deck.resume': 'Đang dở dang',
  'deck.add': 'Thêm thẻ mới',
} as const

export const en: Record<keyof typeof vi, string> = {
  'deck.resume': 'In progress',
  'deck.add': 'Add a new card',
}
`

test('glob conversion', () => {
  assert.ok(globToRegExp('deck-*.spec.ts').test('deck-bulk.spec.ts'))
  assert.ok(!globToRegExp('deck-*.spec.ts').test('card-menu.spec.ts'))
  assert.ok(globToRegExp('apps/web/src/app/**').test('apps/web/src/app/a/b.ts'))
  assert.ok(globToRegExp('**/*.md').test('README.md'))
  assert.ok(globToRegExp('**/*.md').test('docs/a/b.md'))
  assert.ok(globToRegExp('apps/web/src/routes/_app/decks/$deckId/learn.tsx').test('apps/web/src/routes/_app/decks/$deckId/learn.tsx'))
})

test('every spec is covered by at least one feature rule', () => {
  assert.deepEqual(select('apps/web/src/features/catalogue/domain/deck-tree.ts').orphans, [])
})

test('every paths rule names a known feature', () => {
  for (const features of Object.values(config.paths)) {
    for (const feature of features) assert.ok(config.features[feature] !== undefined, feature)
  }
})

test('a deck change runs deck specs only', () => {
  const plan = select('apps/web/src/features/catalogue/domain/deck-tree.ts', 'apps/web/src/features/catalogue/data/sql/select-deck-ancestors.sql')
  assert.equal(plan.runAll, false)
  assert.ok(plan.specs.includes('e2e/deck-subdeck.spec.ts'))
  assert.ok(!plan.specs.includes('e2e/auth.spec.ts'))
  assert.ok(!plan.specs.includes('e2e/a11y-public.spec.ts'))
})

test('shared, app frame and config changes run everything', () => {
  assert.equal(select('apps/web/src/shared/ui/sb-action-menu.tsx').runAll, true)
  assert.equal(select('apps/web/src/app/providers/app-providers.tsx').runAll, true)
  assert.equal(select('apps/web/src/app/shell/app-layout.tsx').runAll, true)
  assert.equal(select('apps/web/src/app/router.ts').runAll, true)
  assert.equal(select('pnpm-lock.yaml').runAll, true)
})

test('a rule for exactly one file wins over its feature directory', () => {
  // M24 step 0b deleted the old screens and their one-file rules; the CSV export hook keeps one.
  const exportCsv = select('apps/web/src/features/decks/hooks/export-deck-csv.ts')
  assert.equal(exportCsv.runAll, false)
  assert.ok(exportCsv.specs.includes('e2e/csv-import.spec.ts'))
  assert.ok(exportCsv.specs.includes('e2e/deck-detail-layout.spec.ts'))
  assert.ok(!exportCsv.specs.includes('e2e/deck-bulk.spec.ts'))
  assert.ok(exportCsv.specs.length < select('apps/web/src/features/decks/hooks/use-deck-operations.ts').specs.length)
})

test('every file named by a paths rule exists', () => {
  for (const glob of Object.keys(config.paths)) {
    if (/[*?]/.test(glob)) continue
    assert.ok(existsSync(resolve(e2eDir, '../../..', glob)), `${glob} is named in affected.json but does not exist`)
  }
})

test('screens in app/ run the specs of their features', () => {
  const plan = select('apps/web/src/app/decks/deck-pages.tsx')
  assert.equal(plan.runAll, false)
  assert.ok(plan.specs.includes('e2e/deck-subdeck.spec.ts'))
  assert.ok(plan.specs.includes('e2e/study-loop.spec.ts'))
  assert.ok(!plan.specs.includes('e2e/admin.spec.ts'))
  assert.ok(!plan.specs.includes('e2e/auth.spec.ts'))
})

test('a screen route runs the specs of its section', () => {
  const admin = select('apps/web/src/routes/_admin/admin/logs.tsx')
  assert.equal(admin.runAll, false)
  assert.deepEqual(admin.specs, ['e2e/a11y-admin.spec.ts', 'e2e/admin.spec.ts', 'e2e/visual-admin.spec.ts'])

  const learn = select('apps/web/src/routes/_app/decks/$deckId/learn.tsx')
  assert.ok(learn.specs.includes('e2e/study-loop.spec.ts'))
  assert.ok(learn.specs.includes('e2e/deck-subdeck.spec.ts'))
  assert.ok(!learn.specs.includes('e2e/admin.spec.ts'))
})

test('root and layout routes, and routes without a rule, run everything', () => {
  assert.equal(select('apps/web/src/routes/__root.tsx').runAll, true)
  assert.equal(select('apps/web/src/routes/_app.tsx').runAll, true)
  assert.equal(select('apps/web/src/routes/brand-new.tsx').runAll, true)
})

test('the route tree follows its routes', () => {
  assert.equal(select('apps/web/src/app/routeTree.gen.ts').runAll, true)
  const plan = select('apps/web/src/app/routeTree.gen.ts', 'apps/web/src/routes/_admin/admin/logs.tsx')
  assert.equal(plan.runAll, false)
  assert.deepEqual(plan.specs, ['e2e/a11y-admin.spec.ts', 'e2e/admin.spec.ts', 'e2e/visual-admin.spec.ts'])
})

test('the visual baseline follows the screens it records, its helpers and its images', () => {
  const visual = (plan) => plan.specs.filter((spec) => spec.startsWith('e2e/visual-'))
  // A feature runs the visual specs of its screens, not the others.
  assert.deepEqual(visual(select('apps/web/src/features/decks/components/deck-form.tsx')), ['e2e/visual-decks.spec.ts'])
  assert.deepEqual(visual(select('apps/web/src/features/study/components/review-game.tsx')), ['e2e/visual-settings.spec.ts', 'e2e/visual-study.spec.ts'])
  assert.deepEqual(visual(select('apps/web/src/features/exams/screens/exam-detail-screen.tsx')), ['e2e/visual-exams.spec.ts'])
  assert.deepEqual(visual(select('apps/web/src/features/auth/screens/sign-in-screen.tsx')), [])
  // Everything a shared component, a design token or the class merge can change: the whole suite, the baseline included.
  for (const file of ['apps/web/src/shared/ui/primitives/button.tsx', 'apps/web/src/shared/ui/sb-page-header.tsx', 'apps/web/src/shared/styles/theme.css', 'apps/web/src/shared/lib/utils.ts', 'apps/web/src/index.css']) {
    assert.equal(select(file).runAll, true, file)
  }
  // The baseline's own files run every visual spec and nothing else.
  const all = specFiles.filter((spec) => spec.startsWith('e2e/visual-'))
  assert.ok(all.length >= 6)
  for (const file of ['apps/web/e2e/visual.ts', 'apps/web/e2e/visual-env.ts', 'apps/web/e2e/geometry.ts', 'apps/web/e2e/__screenshots__/visual-mobile/decks.png']) {
    const plan = select(file)
    assert.equal(plan.runAll, false, file)
    assert.deepEqual(plan.specs, all, file)
  }
})

test('an unknown feature or app file runs everything', () => {
  assert.equal(select('apps/web/src/features/brand-new/x.ts').runAll, true)
  assert.equal(select('apps/web/some-new-dir/x.ts').runAll, true)
})

test('unit tests, docs and server files select nothing', () => {
  const plan = select('apps/web/src/features/decks/domain/deck-tree.test.ts', 'docs/plans/wbs.md', 'supabase/migrations/x.sql')
  assert.deepEqual(plan, { runAll: false, reason: '', specs: [], orphans: [], notes: [] })
})

test('a changed spec runs itself', () => {
  assert.deepEqual(select('apps/web/e2e/deck-bulk.spec.ts').specs, ['e2e/deck-bulk.spec.ts'])
})

test('a changed helper is followed through the helpers that use it', () => {
  const plan = changedDeclarations(change(HELPERS, HELPERS.replace('const DAY = 1', 'const DAY = 2')))
  assert.deepEqual(plan, { names: ['DAY', 'inner', 'outer'], reason: '' })
})

test('comment-only helper changes select nothing', () => {
  assert.deepEqual(changedDeclarations(change(HELPERS, HELPERS.replace('Opens the page.', 'Opens a page.'))), { names: [], reason: '' })
})

test('a removed helper still counts', () => {
  const withoutOther = HELPERS.slice(0, HELPERS.indexOf('export async function other'))
  assert.deepEqual(changedDeclarations(change(HELPERS, withoutOther)).names, ['other'])
})

test('a change outside any helper reports why', () => {
  const plan = changedDeclarations(change(HELPERS, HELPERS.replace("import { expect, type Page }", 'import { type Page }')))
  assert.equal(plan.reason, 'line 1 is outside a helper')
})

test('support.ts runs only the specs that call the changed helpers', () => {
  const specSources = { 'e2e/admin.spec.ts': 'await outer(page)', 'e2e/auth.spec.ts': 'await other(page)' }
  const fileChanges = { [SUPPORT]: change(HELPERS, HELPERS.replace('return DAY', 'return DAY + 1')) }
  const plan = selectSpecs({ changedFiles: [SUPPORT], specFiles, config, fileChanges, specSources })
  assert.equal(plan.runAll, false)
  assert.deepEqual(plan.specs, ['e2e/admin.spec.ts'])
  assert.deepEqual(plan.notes, [`${SUPPORT}: helpers inner, outer -> 1 spec(s)`])
})

test('an inspected file without its diff runs everything', () => {
  assert.equal(select(SUPPORT).runAll, true)
  assert.equal(select(MESSAGES).runAll, true)
})

test('every message file of src/l10n/messages is inspected, and the file that puts them together runs everything', () => {
  assert.equal(inspectKindOf('apps/web/src/l10n/messages/admin-content.ts', config.inspect), 'messages')
  assert.equal(inspectKindOf('apps/web/src/l10n/messages/shell.ts', config.inspect), 'messages')
  assert.equal(inspectKindOf('apps/web/src/l10n/messages.ts', config.inspect), undefined)
  assert.equal(select('apps/web/src/l10n/messages.ts').runAll, true)
})

test('ICU arguments and punctuation split message text', () => {
  assert.deepEqual(messageSegments('{count, plural, other {# thẻ}} trên máy'), ['thẻ', 'trên máy'])
  assert.deepEqual(messageSegments('Dòng {row}: cấu trúc không hợp lệ.'), ['dòng', 'cấu trúc không hợp lệ'])
})

test('spec fragments skip comments and test titles', () => {
  const source = "// Đang dở dang\ntest('Đang dở dang', async () => { await page.getByText(/Đang\\s+dở dang/i) })"
  assert.deepEqual(specFragments(source), ['đang', 'dở dang'])
})

test('message lines are read with their locale', () => {
  const edited = MESSAGE_MODULE.replace("'Đang dở dang'", "'Đang học dở'").replace("'In progress'", "'Unfinished'")
  const { texts, sourceLocale, reason } = changedMessageTexts(change(MESSAGE_MODULE, edited))
  assert.equal(reason, '')
  assert.equal(sourceLocale, 'vi')
  assert.deepEqual(texts, [
    { text: 'Đang dở dang', locale: 'vi' },
    { text: 'Đang học dở', locale: 'vi' },
    { text: 'In progress', locale: 'en' },
    { text: 'Unfinished', locale: 'en' },
  ])
})

test('a change that is not a message line reports why', () => {
  const edited = MESSAGE_MODULE.replace('} as const', '}')
  assert.match(changedMessageTexts(change(MESSAGE_MODULE, edited)).reason, /^not a message line/)
})

test('a message file runs the specs and helpers that use the changed text', () => {
  const edited = MESSAGE_MODULE.replace("'Thêm thẻ mới'", "'Tạo bộ thẻ'")
  const specSources = {
    'e2e/admin.spec.ts': "await page.getByRole('button', { name: /thêm thẻ mới/i })",
    'e2e/auth.spec.ts': 'await other(page)',
    'e2e/pwa.spec.ts': "await page.getByText('Thẻ')",
  }
  const plan = selectSpecs({
    changedFiles: [MESSAGES],
    specFiles,
    config,
    fileChanges: { [MESSAGES]: change(MESSAGE_MODULE, edited) },
    specSources,
    helperSources: { [SUPPORT]: HELPERS },
  })
  assert.equal(plan.runAll, false)
  assert.deepEqual(plan.specs, ['e2e/admin.spec.ts', 'e2e/auth.spec.ts'])
})

test('text of another locale only reaches specs that switch locale', () => {
  const edited = MESSAGE_MODULE.replace("'Add a new card'", "'Add one more card'")
  const specSources = {
    'e2e/admin.spec.ts': "await page.getByText('Add a new card')",
    'e2e/deck-menu-groups.spec.ts': "await localSql(page, \"... 'ui.locale' ...\")\nawait page.getByText('Add a new card')",
  }
  const plan = selectSpecs({
    changedFiles: [MESSAGES],
    specFiles,
    config,
    fileChanges: { [MESSAGES]: change(MESSAGE_MODULE, edited) },
    specSources,
  })
  assert.deepEqual(plan.specs, ['e2e/deck-menu-groups.spec.ts'])
})

// Guard of defect 2026-12-02-gate-stale-base-ref: a stale origin/main made the gate pick another base and run every test.
test('the base branches are fetched before a base is chosen, unless one is named', () => {
  const calls = []
  findBase(undefined, { fetch: () => calls.push('fetch') })
  findBase('HEAD', { fetch: () => calls.push('named') })
  assert.deepEqual(calls, ['fetch'])
})

// M24 (24.1t) added the integration branch rewrite/shadcn as a base; 24.3 merged it into main, so the trunk is the only base again.
test('the bases are origin/main and the local main', () => {
  assert.deepEqual(BASE_CANDIDATES, ['origin/main', 'main'])
})

/** Runs git in `cwd` with a fixed identity; throws on failure. */
function gitIn(cwd, ...args) {
  const result = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'init.defaultBranch=main', ...args], { cwd, encoding: 'utf8' })
  if (result.status !== 0) throw new Error(`git ${args.join(' ')}: ${result.stderr}`)
  return result.stdout.trim()
}

// Guard of defect 2026-12-10-gate-base-count-on-shallow-tip: a `--depth=1` fetch of a moved branch leaves its tip without parents, so counting
// `base..HEAD` took in the whole history and the gate picked main instead of the integration branch the work branch was cut from.
/**
 * A shallow clone of a work branch cut from `shadcn`, after `shadcn` moved on origin: main ← rewrite 1 ← rewrite 2 (← rewrite 3 on origin only),
 * and work = rewrite 2 ← work. Runs `check(clone)` and removes the repositories.
 */
function withMovedIntegrationBranch(check) {
  const dir = mkdtempSync(join(tmpdir(), 'resolve-base-'))
  try {
    const origin = join(dir, 'origin')
    const clone = join(dir, 'clone')
    gitIn(dir, 'init', '-q', origin)
    gitIn(origin, 'commit', '-q', '--allow-empty', '-m', 'main')
    gitIn(origin, 'checkout', '-q', '-b', 'shadcn')
    gitIn(origin, 'commit', '-q', '--allow-empty', '-m', 'rewrite 1')
    gitIn(origin, 'commit', '-q', '--allow-empty', '-m', 'rewrite 2')
    gitIn(dir, 'clone', '-q', '--no-single-branch', '--depth=5', `file://${origin}`, clone)
    gitIn(clone, 'checkout', '-q', '-b', 'work', 'origin/shadcn')
    gitIn(clone, 'commit', '-q', '--allow-empty', '-m', 'work')
    gitIn(origin, 'commit', '-q', '--allow-empty', '-m', 'rewrite 3')
    check(clone)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

test('the nearest base is found in a shallow clone after its integration branch moved', () => {
  withMovedIntegrationBranch((clone) => {
    gitIn(clone, 'fetch', '-q', '--depth=1', 'origin', '+refs/heads/shadcn:refs/remotes/origin/shadcn')
    assert.equal(resolveBase(undefined, { cwd: clone, candidates: ['origin/main', 'origin/shadcn'] }), 'origin/shadcn')
  })
})

// Same defect: re-fetching a known base with `--depth=1` cut its history on every run, and each gate then paid a deepening fetch (10 s here).
test('fetching a base the shallow clone already has keeps its history joined to HEAD', () => {
  withMovedIntegrationBranch((clone) => {
    fetchBases({ cwd: clone, branches: ['shadcn'] })
    assert.equal(gitIn(clone, 'rev-parse', 'origin/shadcn'), gitIn(join(clone, '../origin'), 'rev-parse', 'shadcn'))
    assert.equal(gitIn(clone, 'rev-list', '--count', 'origin/shadcn..HEAD'), '1')
  })
})

// Guard of defect 2026-12-02-gate-stale-base-ref: a base read from origin is fetched first, so a stale ref is never picked.
test('every base read from origin is fetched before a base is chosen', () => {
  const remoteBranches = BASE_CANDIDATES.filter((candidate) => candidate.startsWith('origin/')).map((candidate) => candidate.slice('origin/'.length))
  assert.deepEqual([...FETCHED_BRANCHES].sort(), remoteBranches.sort())
})
