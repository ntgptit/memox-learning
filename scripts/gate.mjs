#!/usr/bin/env node
/**
 * `pnpm gate`: the pre-merge gate, split by what the diff touches (frontend, backend, tooling) so each change runs only its own checks.
 *
 *   node scripts/gate.mjs                 plan from the diff vs the nearest base (origin/main, fetched first), run it, time every step
 *   node scripts/gate.mjs --list          print the plan, run nothing
 *   node scripts/gate.mjs --base <ref>    compare with another base
 *   node scripts/gate.mjs --all           every area, whatever the diff says, and the whole unit suite: the one full run (`pnpm check` after it
 *                                         runs every test a second time)
 *   node scripts/gate.mjs --jobs <n>      steps run at once (default: cores - 1, at most 3); 1 = one at a time with live output
 *   node scripts/gate.mjs --keep-going    do not stop at the first failing step: run them all, so every step has a timing
 *   node scripts/gate.mjs --timings <f>   also write the per-step timings to a JSON file
 *
 * Areas (a file belongs to the first that matches):
 *   web      apps/web                                          typecheck, lint (with check-structure and check-ui), unit tests by diff, production build
 *            (build skipped when every web file is a test or in domain/, data/, stores/, hooks/)
 *   edge     supabase/functions (Edge Functions, TypeScript)   typecheck, lint, its unit tests
 *   db       the rest of supabase/, powersync/                 test:db on real PostgreSQL, plus the unit tests that guard client/server parity
 *   scripts  scripts/                                          node --test of every scripts/*.test.mjs (as test:scripts)
 *   ebook-templates  packages/ebook-templates                 with web; also ebook-layout: the reading rules on every volume in a real Chromium
 *   ebook-layout     tools/ebook-pipeline/reading-rules.mjs    the same layout guard, with tools:ebook-pipeline
 *   verify-screen  docs/screens/*.yaml|json (registry, route samples, recipe baseline)  node --test of scripts/verify-screen*.test.mjs (sample ids vs seeds), with tools:ui-inventory and tools:qa-artifacts
 *   tools:X  tools/X (Python)                                  that tool's unittest; tools:qa-artifacts also for docs/qa, wbs task YAML, docs/product
 *   registry apps/web/src, docs/screens, wbs task YAML, docs/product, tools/ui-inventory (with their own area)   `ui_inventory validate` on the real registry
 *   config   root package.json, lockfile, workspace file      web + edge + scripts (static checks and build; unit tests by diff, never the whole suite)
 * On a long-lived branch (rewrite/*), the diff vs main is everything: compare with the commit you started from (`--base <ref>`), e.g. the parent
 * of a merge (`--base HEAD^1`).
 *   .github  CI workflows (run by hand only)                   nothing
 * Docs, .claude, markdown and the rest touch no area: nothing runs. No base to compare with: every area runs.
 * The e2e suite is off (AGENTS.md): to bring it back, replace the `web-build` step with `node scripts/e2e-affected.mjs --gate`.
 */
import { spawn } from 'node:child_process'
import { readdirSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { changedSince, findBase } from './e2e-affected.mjs'
import { commandSpec } from './spawn-command.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const WEB = '@memox/web'
const EBOOK_TEMPLATES = '@memox/ebook-templates'
const EDGE = '@memox/edge-functions'
const SRS_REMINDER = '@memox/srs-reminder'
/** Tools whose tests run with `python3 -m unittest`. */
const PYTHON_TOOLS = ['defect-log', 'ebook-art-gen', 'qa-artifacts', 'ui-inventory']

const CONFIG_FILES = new Set(['package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml'])

/**
 * Files tools/qa-artifacts reads besides the registry (model.py QA_DIR, TASK_GLOB; parity.py ARP_DIR, REGISTER_DIR, SPEC_DOCS): its real-repo test
 * checks docs/qa and its generated views against them, so a diff of them runs that test (defect 2026-12-11-gate-skips-qa-artifacts-on-its-inputs).
 */
const QA_ARTIFACTS_INPUTS = [/^docs\/qa\//, /^docs\/implementation\/wbs\/tasks\/[^/]+\.yaml$/, /^docs\/product\/.+\.md$/]

/**
 * Files `ui_inventory validate` reads besides the registry (validate.py WEB_SRC, wbs_features; the paths a registry row cites): every source and
 * test file of apps/web/src (route files, screens, overlays, the impl and tests rows name, the messages a screen shows), the WBS task files and the
 * product docs rows cite. A diff of them runs validate on the real registry (defect 2026-12-12-registry-validate-red-on-main-unseen).
 */
const REGISTRY_INPUTS = [/^apps\/web\/src\//, /^docs\/screens\/[^/]+\.(yaml|json)$/, /^docs\/implementation\/wbs\/tasks\/[^/]+\.yaml$/, /^docs\/product\//, /^tools\/ui-inventory\//]

/** Areas a repo-relative file belongs to (empty: it needs no gate); `registry` joins whatever area the file has when validate reads it. */
export function areasOf(file) {
  const areas = baseAreasOf(file)
  return REGISTRY_INPUTS.some((pattern) => pattern.test(file)) ? [...areas, 'registry'] : areas
}

function baseAreasOf(file) {
  if (CONFIG_FILES.has(file)) return ['web', 'ebook-templates', 'srs-reminder', 'edge', 'scripts']
  if (file.startsWith('packages/ebook-templates/')) return ['ebook-templates', 'web']
  // The reminder engine runs in the app and, copied byte for byte, in the srs-reminders Edge Function (engine-copy.test.ts).
  if (file.startsWith('packages/srs-reminder/')) return ['srs-reminder', 'web', 'edge']
  if (file.startsWith('apps/web/')) return ['web']
  if (file.startsWith('supabase/functions/')) return ['edge']
  if (file.startsWith('supabase/') || file.startsWith('powersync/')) return ['db']
  if (file.startsWith('scripts/')) return ['scripts']
  // The registry and the route samples feed `ui_inventory routes` (routes --check in its tests), the in-scope screens of qa_artifacts and the
  // whole-site verify-screen list, whose sample ids scripts/verify-screen.test.mjs checks against the seeds (24.2x); the .json baseline of the data
  // states without a recipe is compared with the registry by tools/ui-inventory/tests/test_recipes.py (M24 P0).
  if (/^docs\/screens\/[^/]+\.(yaml|json)$/.test(file)) return ['tools:ui-inventory', 'tools:qa-artifacts', 'verify-screen']
  if (QA_ARTIFACTS_INPUTS.some((pattern) => pattern.test(file))) return ['tools:qa-artifacts']
  // Task files of the screen registry: tools/ui-inventory/tests/test_tasks.py validates docs/tasks/_template.yaml against the real registry.
  if (/^docs\/tasks\/[^/]+\.yaml$/.test(file)) return ['tools:ui-inventory']
  const tool = /^tools\/([^/]+)\//.exec(file)?.[1]
  if (file === 'tools/ebook-pipeline/reading-rules.mjs') return ['tools:ebook-pipeline', 'ebook-layout']
  if (tool === 'ebook-pipeline') return ['tools:ebook-pipeline']
  if (tool !== undefined && PYTHON_TOOLS.includes(tool)) return [`tools:${tool}`]
  return []
}

/** Every node test file of scripts/, sorted. */
export function scriptTests() {
  return readdirSync(resolve(ROOT, 'scripts')).filter((name) => name.endsWith('.test.mjs')).sort().map((name) => `scripts/${name}`)
}

/**
 * `needs`: ids of steps that must pass first (the build output). `heavy`: slow enough to start before the cheap steps when jobs run in parallel.
 * `group`: steps of one group never run at the same time. CPU_GROUP holds the Vitest runs (web + edge, ebook-templates; `unit --all` runs the
 * ebook-templates suite too) and the steps that load every core (build, lint): run side by side on a busy machine, Vitest's 5 s test timeout and
 * 1 s waitFor ran out (defect 2026-12-09-unit-timeouts-under-parallel-gate-recur).
 */
const step = (id, label, command, args, { env = {}, needs = [], heavy = false, group = null } = {}) => ({ id, label, command, args, env, needs, heavy, group })
export const CPU_GROUP = 'cpu'

/** The steps for a set of areas, in plan order: cheap static checks first, slow ones (build, database) last. Steps with no `needs` can run side by side. */
export function planGate(areas, { unitArgs = [], webBuild = true } = {}) {
  const has = (area) => areas.has(area)
  const steps = []
  if (has('web')) {
    steps.push(step('web-typecheck', 'web: typecheck', 'pnpm', ['--filter', WEB, 'run', 'typecheck']))
    steps.push(step('web-lint', 'web: lint + structure + ui rules', 'pnpm', ['--filter', WEB, 'run', 'lint'], { group: CPU_GROUP }))
  }
  if (has('ebook-templates')) {
    steps.push(step('ebook-templates-typecheck', 'ebook-templates: typecheck', 'pnpm', ['--filter', EBOOK_TEMPLATES, 'run', 'typecheck']))
    steps.push(step('ebook-templates-lint', 'ebook-templates: lint + structure and pattern rules', 'pnpm', ['--filter', EBOOK_TEMPLATES, 'run', 'lint']))
    steps.push(step('ebook-templates-test', 'ebook-templates: unit tests', 'pnpm', ['--filter', EBOOK_TEMPLATES, 'run', 'test'], { group: CPU_GROUP }))
  }
  // Real Chromium, synthetic content, no backend: the misalignments jsdom cannot see. About 10 s.
  if (has('ebook-templates') || has('ebook-layout')) {
    steps.push(step('ebook-layout', 'ebook-templates: component layout (reading rules, real browser)', 'node', ['packages/ebook-templates/tests/layout/layout-check.mjs'], { group: CPU_GROUP }))
  }
  if (has('srs-reminder')) {
    steps.push(step('srs-reminder-typecheck', 'srs-reminder: typecheck', 'pnpm', ['--filter', SRS_REMINDER, 'run', 'typecheck']))
    steps.push(step('srs-reminder-lint', 'srs-reminder: lint', 'pnpm', ['--filter', SRS_REMINDER, 'run', 'lint']))
    steps.push(step('srs-reminder-test', 'srs-reminder: unit tests (time zones, parity)', 'pnpm', ['--filter', SRS_REMINDER, 'run', 'test'], { group: CPU_GROUP }))
  }
  if (has('edge')) {
    steps.push(step('edge-typecheck', 'edge: typecheck', 'pnpm', ['--filter', EDGE, 'run', 'typecheck']))
    steps.push(step('edge-lint', 'edge: lint', 'pnpm', ['--filter', EDGE, 'run', 'lint']))
  }
  if (has('web') || has('db')) {
    // web: Vitest by import graph; db: the always-run guards (schema/rpc/SQL parity). Both also run the edge tests.
    const label = unitArgs.includes('--all') ? 'unit tests: the whole suite (web + edge)' : 'unit tests by diff (web + edge)'
    steps.push(step('unit', label, 'node', ['scripts/unit-affected.mjs', ...unitArgs], { heavy: true, group: CPU_GROUP }))
  } else if (has('edge')) {
    steps.push(step('edge-test', 'edge: unit tests', 'pnpm', ['--filter', EDGE, 'run', 'test']))
  }
  if (has('web') && webBuild) {
    // --logLevel warn: the list of built files was most of the gate's log (M24, 24.1t).
    steps.push(step('web-build', 'web: production build', 'pnpm', ['--filter', WEB, 'exec', 'vite', 'build', '--logLevel', 'warn'], { heavy: true, group: CPU_GROUP }))
    steps.push(step('web-bundle', 'web: no dev-only code in the bundle', 'node', ['scripts/check-production-bundle.mjs'], { needs: ['web-build'] }))
  }
  if (has('db')) steps.push(step('db', 'db: PostgreSQL tests', 'pnpm', ['test:db'], { heavy: true }))
  // Every test file of scripts/, read from the folder: the hand list of `test:scripts` in package.json left new files out (24.2x).
  if (has('scripts')) steps.push(step('scripts', 'scripts: node tests', 'node', ['--test', ...scriptTests()]))
  else {
    if (has('verify-screen')) steps.push(step('verify-screen', 'verify-screen: node tests', 'node', ['--test', ...scriptTests().filter((file) => /^scripts\/verify-screen[^/]*\.test\.mjs$/.test(file))]))
    if (has('web')) steps.push(step('unit-affected-guard', 'scripts: fs-reading tests in ALWAYS', 'node', ['--test', 'scripts/unit-affected.test.mjs']))
  }
  for (const tool of PYTHON_TOOLS) {
    if (has(`tools:${tool}`)) {
      steps.push(step(`tool-${tool}`, `tools/${tool}: unittest`, 'python3', ['-m', 'unittest', 'discover', '-s', `tools/${tool}/tests`], { env: { PYTHONPATH: `tools/${tool}` } }))
    }
  }
  if (has('tools:ebook-pipeline')) {
    steps.push(step('tool-ebook-pipeline', 'tools/ebook-pipeline: offline suites', 'node', ['tools/ebook-pipeline/test-all.mjs']))
  }
  // About 4 s, beside the other steps: the real registry against the code, which the unittests (a registry built in a temp folder) never read.
  if (has('registry')) steps.push(step('registry-validate', 'registry: ui_inventory validate (docs/screens vs the code)', 'python3', ['-m', 'ui_inventory', 'validate'], { env: { PYTHONPATH: 'tools/ui-inventory' } }))
  return steps
}

/**
 * Files whose change cannot alter what the production build sees beyond what typecheck catches: tests, and the layers that hold no markup or styling
 * (`domain/`, `data/`, `stores/`, `hooks/`: AGENTS.md "Quy ước", no import of components/ui or shared/ui there). Typecheck, lint and the unit tests still cover them.
 */
export function isLogicOnly(file) {
  if (file.startsWith('packages/ebook-templates/tests/')) return true
  if (file.startsWith('packages/srs-reminder/')) return true
  if (!file.startsWith('apps/web/')) return false
  if (/\.test\.tsx?$/.test(file) || file.startsWith('apps/web/e2e/')) return true
  return file.startsWith('apps/web/src/') && /\/(domain|data|stores|hooks)\//.test(file)
}

/** Whether the web part of a diff needs the production build: any web file that is not logic-only (null: no base, so yes). */
export function webNeedsBuild(changedFiles) {
  if (changedFiles === null) return true
  return changedFiles.some((file) => areasOf(file).includes('web') && !isLogicOnly(file))
}

/** Areas for a diff; `null` changedFiles (no base) means every area. */
export function areasFor(changedFiles) {
  const all = new Set(['web', 'ebook-templates', 'ebook-layout', 'srs-reminder', 'edge', 'db', 'scripts', 'verify-screen', ...PYTHON_TOOLS.map((tool) => `tools:${tool}`), 'tools:ebook-pipeline', 'registry'])
  if (changedFiles === null) return all
  return new Set(changedFiles.flatMap(areasOf))
}

/** What the unit step compares with: the base chosen by the gate (already fetched), or the whole suite with --all. */
export function unitArgsFor({ all, found }) {
  if (all) return ['--all']
  return found === null ? [] : ['--base', found.base]
}

/** Parallel jobs by default: leave one core for the system, never more than 3 (the heavy steps already use several cores each). */
const DEFAULT_JOBS = Math.max(1, Math.min(3, availableParallelism() - 1))

function parseArgs(argv) {
  const valueOf = (flag) => {
    const index = argv.indexOf(flag)
    return index === -1 ? undefined : argv[index + 1]
  }
  const jobs = Number(valueOf('--jobs') ?? DEFAULT_JOBS)
  return {
    list: argv.includes('--list'),
    all: argv.includes('--all'),
    keepGoing: argv.includes('--keep-going'),
    jobs: Number.isInteger(jobs) && jobs >= 1 ? jobs : DEFAULT_JOBS,
    requestedBase: valueOf('--base'),
    timingsFile: valueOf('--timings'),
  }
}

/**
 * Runs one step. With `live` its output streams as it comes; otherwise it is collected and handed back, so parallel steps do not interleave. The
 * command starts through commandSpec (pnpm is pnpm.cmd on Windows). A step that cannot start says why in both modes: live, the error goes to
 * stderr at once, since its collected output is never printed (defect 2026-12-12-gate-spawn-fails-on-windows). `cwd` is for tests.
 */
export function runStep(item, live, { cwd = ROOT } = {}) {
  return new Promise((done) => {
    const started = Date.now()
    const chunks = []
    let settled = false
    const finish = (status) => {
      if (settled) return
      settled = true
      done({ id: item.id, label: item.label, seconds: (Date.now() - started) / 1000, status, output: Buffer.concat(chunks).toString() })
    }
    const spec = commandSpec(item.command, item.args)
    const child = spawn(spec.command, spec.args, { cwd, env: { ...process.env, ...item.env }, shell: spec.shell, stdio: live ? 'inherit' : ['ignore', 'pipe', 'pipe'] })
    child.stdout?.on('data', (chunk) => chunks.push(chunk))
    child.stderr?.on('data', (chunk) => chunks.push(chunk))
    child.on('error', (error) => {
      const message = `Gate step could not start: ${item.command} ${item.args.join(' ')}: ${error.message}\n`
      chunks.push(Buffer.from(message))
      if (live) process.stderr.write(message)
      finish(1)
    })
    child.on('close', (code) => finish(code ?? 1))
  })
}

/** The next step that can start: all its `needs` passed and no step of its `group` running (`busyGroups`), heavy ones first, then plan order. */
export function nextReady(pending, passed, busyGroups = new Set()) {
  const ready = pending.filter((item) => item.needs.every((id) => passed.has(id)) && (item.group === null || !busyGroups.has(item.group)))
  return ready.find((item) => item.heavy) ?? ready[0]
}

/**
 * Runs the plan with at most `jobs` steps at a time, each only after the steps it needs. A failure stops new steps from starting (running ones finish)
 * unless `keepGoing`. Steps that never started are reported as skipped. Resolves with { results, skipped }.
 */
function runPlan(steps, { jobs, keepGoing }) {
  const live = jobs === 1
  const pending = [...steps]
  const passed = new Set()
  const results = []
  let running = 0
  const busyGroups = new Set()
  let stopped = false
  return new Promise((resolveAll) => {
    const launch = () => {
      while (running < jobs && !stopped) {
        const item = nextReady(pending, passed, busyGroups)
        if (item === undefined) break
        pending.splice(pending.indexOf(item), 1)
        running += 1
        if (item.group !== null) busyGroups.add(item.group)
        console.log(`\n$ ${item.label}`)
        runStep(item, live).then((result) => {
          running -= 1
          if (item.group !== null) busyGroups.delete(item.group)
          results.push(result)
          if (!live) process.stdout.write(`\n--- ${result.label} (${result.seconds.toFixed(1)} s)\n${result.output}`)
          if (result.status === 0) passed.add(result.id)
          if (result.status !== 0) console.error(`\nGate step failed: ${result.label}`)
          if (result.status !== 0 && !keepGoing) stopped = true
          launch()
        })
      }
      if (running === 0) resolveAll({ results, skipped: pending })
    }
    launch()
  })
}

async function main() {
  const { list, all, requestedBase, keepGoing, jobs, timingsFile } = parseArgs(process.argv.slice(2))
  const found = all ? null : findBase(requestedBase)
  let changedFiles = null
  if (found !== null) {
    changedFiles = changedSince(found.mergeBase)
    console.log(`Base ${found.base}: ${changedFiles.length} changed file(s)`)
  } else {
    console.log(all ? 'Every area (--all).' : 'No base branch to compare with: every area.')
  }
  const areas = areasFor(changedFiles)
  console.log(`Areas: ${areas.size === 0 ? 'none' : [...areas].join(', ')}`)
  const webBuild = webNeedsBuild(changedFiles)
  if (areas.has('web') && !webBuild) console.log('Web diff is logic/test only: production build skipped.')
  // The unit step diffs against the base chosen here (already fetched), not a second choice of its own.
  const steps = planGate(areas, { unitArgs: unitArgsFor({ all, found }), webBuild })
  if (steps.length === 0) {
    console.log('Nothing to run: no change needs a gate (docs, .claude and the like).')
    return 0
  }
  for (const [index, item] of steps.entries()) console.log(`${index + 1}. ${item.label}`)
  if (list) return 0

  console.log(`Running with ${jobs} job(s)${jobs === 1 ? '' : ' (--jobs 1 for one step at a time)'}.`)
  const started = Date.now()
  const { results, skipped } = await runPlan(steps, { jobs, keepGoing })
  report(results, skipped, (Date.now() - started) / 1000, timingsFile)
  return results.find((result) => result.status !== 0)?.status ?? (skipped.length > 0 ? 1 : 0)
}

/** Per-step time with its share of the summed step time, the wall time of the whole run, and `--timings <file>` as JSON for comparing runs. */
function report(results, skipped, wall, timingsFile) {
  const sum = results.reduce((total, t) => total + t.seconds, 0)
  console.log('\nGate timings:')
  for (const { label, seconds, status } of results) {
    const share = sum === 0 ? 0 : (seconds / sum) * 100
    console.log(`  ${status === 0 ? 'ok  ' : 'FAIL'} ${seconds.toFixed(1).padStart(6)} s ${share.toFixed(0).padStart(3)}%  ${label}`)
  }
  for (const item of skipped) console.log(`  skip        ${item.label} (needs ${item.needs.join(', ') || 'an earlier step'} or the run stopped)`)
  console.log(`  steps ${sum.toFixed(1)} s, wall ${wall.toFixed(1)} s`)
  if (timingsFile === undefined) return
  const steps = results.map(({ id, label, seconds, status }) => ({ id, label, seconds, status }))
  writeFileSync(resolve(ROOT, timingsFile), `${JSON.stringify({ wall, sum, steps, skipped: skipped.map((item) => item.id) }, null, 2)}\n`)
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await main())
