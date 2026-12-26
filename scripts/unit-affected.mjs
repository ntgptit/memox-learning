#!/usr/bin/env node
/**
 * Runs the unit tests affected by the current git diff (the Vitest half of `pnpm gate`).
 *
 *   node scripts/unit-affected.mjs              tests related to the diff vs origin/main (committed + working tree + untracked)
 *   node scripts/unit-affected.mjs --list       print the plan, run nothing
 *   node scripts/unit-affected.mjs --base <ref> compare with another base
 *   node scripts/unit-affected.mjs --all        the whole suite (pnpm gate --all)
 *
 * apps/web: tests are picked by export name (scripts/symbol-impact.mjs): the exports the diff changes, then the files that import those names, up
 * to the test files; a change to one component of the `@/shared/ui` barrel no longer runs every test behind the barrel. Where a name cannot be
 * told, the file is followed by import with `vitest related`, as are changed files that are not scripts (stylesheets). A changed entry of the
 * message catalogue runs the tests of the files that name its id, not every test behind tests/render.tsx (scripts/message-impact.mjs). What
 * neither can see:
 * Configuration (package.json, lockfile, workspace, vite.config, tsconfig, .env) never runs the whole suite: the owner chose speed (2026-12-02),
 * typecheck and the production build of the gate still catch what breaks there, and `pnpm check` runs everything. A changed fixture of
 * apps/web/tests/fixtures runs the tests that name its file.
 *   ALWAYS       tests that read other files with fs (style sources, .sql files, migrations): they always run
 * supabase/functions is small (under a second): its tests always run.
 * `pnpm check` and `pnpm test` still run everything; so does the manual CI.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { changedSince, findBase } from './e2e-affected.mjs'
import { CATALOGUE_PROVIDERS, changedMessageIds, MESSAGE_AREA, messageUsers } from './message-impact.mjs'
import { commandSpec } from './spawn-command.mjs'
import { affectedExports, changedLines, isTestFile, planSymbolImpact } from './symbol-impact.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const WEB = 'apps/web'

/** Folders of apps/web whose changed files are followed through the import graph. */
const RELATED_ROOTS = [`${WEB}/src/`, `${WEB}/tests/`]

export const ALWAYS = [
  'src/app/pwa/pwa-install-prompt.test.tsx',
  'src/app/shell/launch.contract.test.ts',
  'src/app/shell/first-paint.contract.test.ts',
  'src/app/pwa/push-sw.contract.test.ts',
  'src/architecture-guard.test.ts',
  'src/features/auth/domain/permission-codes.contract.test.ts',
  'src/app/shell/account-menu.test.tsx',
  'src/app/admin/admin-layout.test.tsx',
  'src/app/admin/admin-frame.test.tsx',
  'src/features/accounts/screens/roles-screen.test.tsx',
  'src/features/accounts/screens/role-form-screen.test.tsx',
  'src/features/accounts/screens/user-detail-screen.test.tsx',
  'src/features/admin/domain/admin-nav.test.ts',
  'src/features/admin/domain/audit-actions.contract.test.ts',
  'src/shared/hooks/audio-background.contract.test.ts',
  'src/shared/ui/illustration/cover-illustration.test.tsx',
  'src/features/exams/ui/exam-audio-key.contract.test.ts',
  'src/shared/lib/ui-choice-lists.contract.test.ts',
  'src/shared/lib/app-locale-dates.contract.test.ts',
  'src/app/admin/table-searches.test.ts',
  'src/app/routing/in-page-navigation-scroll.contract.test.ts',
  'src/app/shell/phone-bar-title.contract.test.ts',
  'src/features/exam-authoring/hooks/use-builder-site.test.ts',
  'src/features/notifications/domain/kind-catalogue.integration.test.ts',
  'src/features/notifications/domain/payload.contract.test.ts',
  'src/features/media/data/published-media-urls.contract.test.ts',
  'src/infrastructure/powersync/packaged-sql.contract.test.ts',
  'src/infrastructure/powersync/schema-parity.contract.test.ts',
  'src/infrastructure/powersync/sync-stream-names.contract.test.ts',
  'src/infrastructure/powersync/seed-catalogue.contract.test.ts',
  'src/infrastructure/supabase/rpc-names.test.ts',
  'src/shared/hooks/back-navigation.contract.test.ts',
  'src/shared/lib/language-name.contract.test.ts',
  'src/shared/lib/reader-theme.test.ts',
  'src/shared/lib/text-size.test.ts',
  'src/shared/lib/utils.test.ts',
  'src/shared/styles/behaviour-layers.contract.test.ts',
  'src/shared/styles/declared-tokens.contract.test.ts',
  'src/shared/styles/ebook-templates-source.contract.test.ts',
  'src/shared/styles/fill-page.contract.test.ts',
  'src/shared/styles/horizontal-scroll.contract.test.ts',
  'src/shared/styles/page-transition.contract.test.ts',
  'src/shared/styles/tap-feedback.contract.test.ts',
  'src/shared/styles/korean-line-break.contract.test.ts',
  'src/shared/styles/tokens-contrast.contract.test.ts',
  'src/shared/styles/type-roles.contract.test.ts',
  'src/shared/styles/typing-hides-tabs.contract.test.ts',
]

/**
 * The changed files of apps/web to look at, repo-relative: those under src/ and tests/ that still exist (a deleted file cannot be followed; its
 * importers changed too, or typecheck fails).
 */
export function planUnitTests({ changedFiles, exists = () => true }) {
  return { full: false, reason: '', related: changedFiles.filter((file) => RELATED_ROOTS.some((root) => file.startsWith(root)) && exists(file)) }
}

const SCRIPT_SOURCE = /\.(ts|tsx|js|jsx)$/

/**
 * Splits the files to follow into the tests to run and the files `vitest related` still follows (header: by name, then by file where a name
 * cannot be told). `readChange(file)` gives { source, diff } of a changed file (`diff` null: new on the branch); `sources` maps every source file
 * of apps/web that can import another to its text. Returns { tests, related, notes }, paths relative to apps/web.
 */
export function narrowBySymbols({ files, readChange, sources }) {
  const tests = new Set()
  const related = new Set()
  const changed = []
  // Area files whose diff only changes entries: followed by name, but not through the catalogue providers; the users of the ids are added below.
  const catalogue = []
  const messageIds = new Set()
  const notes = []
  for (const file of files) {
    if (isTestFile(file)) tests.add(file)
    else if (file.endsWith('.d.ts')) notes.push(`${file}: declarations only, nothing to run`)
    else if (file.startsWith(`${WEB}/tests/fixtures/`)) {
      // Fixtures are read with fs, outside the import graph: the tests that name the file read it.
      const name = file.slice(file.lastIndexOf('/') + 1)
      const readers = [...sources].filter(([path, source]) => isTestFile(path) && source.includes(name)).map(([path]) => path)
      notes.push(`${file}: fixture read by ${readers.length} test(s)`)
      for (const reader of readers) tests.add(reader)
    }
    else if (!SCRIPT_SOURCE.test(file)) related.add(file)
    else {
      const { source, diff } = readChange(file)
      const names = diff === null ? affectedExports(source, { all: true }) : affectedExports(source, { lines: changedLines(diff) })
      const ids = diff !== null && MESSAGE_AREA.test(file) ? changedMessageIds(diff) : null
      if (ids !== null) {
        notes.push(`${file}: ${ids.length} message id(s)${ids.length > 0 ? `: ${ids.slice(0, 8).join(', ')}${ids.length > 8 ? ', …' : ''}` : ''}`)
        for (const id of ids) messageIds.add(id)
        catalogue.push({ file, names })
        continue
      }
      notes.push(`${file}: ${names === null ? 'exports cannot be listed, followed by file' : names.length === 0 ? 'no runtime change' : names.join(', ')}`)
      changed.push({ file, names })
    }
  }
  const users = messageIds.size === 0 ? [] : messageUsers([...messageIds], sources)
  if (users.length > 0) notes.push(`message id(s) named by ${users.length} file(s): ${users.join(', ')}`)
  for (const user of users) {
    if (isTestFile(user)) tests.add(user)
    else changed.push({ file: user, names: affectedExports(sources.get(user), { all: true }) })
  }
  const impacts = [planSymbolImpact({ changed, sources })]
  if (catalogue.length > 0) impacts.push(planSymbolImpact({ changed: catalogue, sources, stopAt: new Set(CATALOGUE_PROVIDERS) }))
  for (const impact of impacts) {
    for (const file of impact.tests) tests.add(file)
    for (const file of impact.fallback) related.add(file)
  }
  const relativeToWeb = (file) => file.slice(WEB.length + 1)
  return { tests: [...tests].map(relativeToWeb), related: [...related].map(relativeToWeb), notes }
}

/** Reads a changed file as { source, diff }: `diff` is its zero-context diff since `mergeBase`, or null when the file is new on the branch. */
export function changeReader(mergeBase) {
  return (file) => {
    const atBase = spawnSync('git', ['cat-file', '-e', `${mergeBase}:${file}`], { cwd: ROOT, stdio: 'ignore' }).status === 0
    const diff = atBase ? spawnSync('git', ['diff', '-U0', mergeBase, '--', file], { cwd: ROOT, encoding: 'utf8' }).stdout : null
    return { source: readFileSync(resolve(ROOT, file), 'utf8'), diff }
  }
}

/** Every file of apps/web/src and apps/web/tests that can import another, with its text. */
export function readSources() {
  const sources = new Map()
  const walk = (dir) => {
    for (const entry of readdirSync(resolve(ROOT, dir), { withFileTypes: true })) {
      const path = `${dir}/${entry.name}`
      if (entry.isDirectory()) walk(path)
      else if (SCRIPT_SOURCE.test(entry.name)) sources.set(path, readFileSync(resolve(ROOT, path), 'utf8'))
    }
  }
  for (const root of RELATED_ROOTS) walk(root.replace(/\/$/, ''))
  return sources
}

/** Runs one pnpm command and prints its wall time, so the gate's single "unit" step can be split into its parts. */
function run(args, label) {
  const started = Date.now()
  const spec = commandSpec('pnpm', args)
  const result = spawnSync(spec.command, spec.args, { cwd: ROOT, stdio: 'inherit', shell: spec.shell })
  if (result.error !== undefined) console.error(`unit-affected: could not start pnpm ${args.join(' ')}: ${result.error.message}`)
  const status = result.status ?? 1
  console.log(`unit-affected: ${label} took ${((Date.now() - started) / 1000).toFixed(1)} s`)
  return status
}

const WIN32_CMD_SAFE_CHARS = 6500

/** Builds the pnpm args for the web Vitest step, falling back to full web test when Windows cmd.exe arg length would overflow. */
export function buildWebVitestStep({ narrowed, tests, platform = process.platform }) {
  const web = ['--filter', '@memox/web', 'exec', 'vitest']
  const args =
    narrowed.related.length > 0
      ? [...web, 'related', '--run', '--passWithNoTests', ...narrowed.related, ...tests]
      : [...web, 'run', ...tests]
  if (platform === 'win32' && args.join(' ').length > WIN32_CMD_SAFE_CHARS) {
    return {
      label: `full web suite (${tests.length} targeted test(s) exceed Windows command-line limit)`,
      args: ['--filter', '@memox/web', 'test'],
    }
  }
  return narrowed.related.length > 0
    ? { label: `${tests.length} test(s) and the tests related to ${narrowed.related.length} file(s)`, args }
    : { label: `${tests.length} test(s) (${narrowed.tests.length} by name, ${ALWAYS.length} always-run)`, args }
}

function main() {
  const argv = process.argv.slice(2)
  const list = argv.includes('--list')
  const baseIndex = argv.indexOf('--base')
  const all = argv.includes('--all')
  const found = all ? null : findBase(baseIndex === -1 ? undefined : argv[baseIndex + 1])

  let plan = { full: true, reason: all ? '--all' : 'no base branch to compare with', related: [] }
  let mergeBase = null
  if (found !== null) {
    mergeBase = found.mergeBase
    const changedFiles = changedSince(mergeBase)
    console.log(`Base ${found.base}: ${changedFiles.length} changed file(s)`)
    plan = planUnitTests({ changedFiles, exists: (file) => existsSync(resolve(ROOT, file)) })
  }

  if (plan.full) {
    console.log(`Running every unit test: ${plan.reason}`)
    return list ? 0 : run(['-r', '--if-present', 'test'], 'full suite')
  }
  const readChange = changeReader(mergeBase)
  const narrowed = narrowBySymbols({ files: plan.related, readChange, sources: readSources() })
  console.log(`${plan.related.length} changed file(s) of ${WEB}: changed exports by file`)
  for (const note of narrowed.notes) console.log(`  ${note}`)
  console.log(`Tests reached by name: ${narrowed.tests.length}; files still followed by import: ${narrowed.related.length}; plus ${ALWAYS.length} test(s) that read files from disk.`)
  if (list) {
    for (const test of narrowed.tests) console.log(`  test ${test}`)
    for (const file of narrowed.related) console.log(`  related ${file}`)
    return 0
  }

  // One Vitest run for the web: each start loads the config and both projects again (about 2 s), and a run ends with idle workers waiting for its
  // slowest file. `vitest related` also runs the test files it is given.
  const tests = [...new Set([...narrowed.tests, ...ALWAYS])]
  const steps = [
    buildWebVitestStep({ narrowed, tests }),
    { label: 'edge tests', args: ['--filter', '@memox/edge-functions', 'test'] },
  ]
  for (const step of steps) {
    const status = run(step.args, step.label)
    if (status !== 0) return status
  }
  return 0
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main())
