import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { areasFor, areasOf, CPU_GROUP, isLogicOnly, nextReady, planGate, runStep, unitArgsFor, webNeedsBuild } from './gate.mjs'

const ids = (changedFiles) => planGate(areasFor(changedFiles), { webBuild: webNeedsBuild(changedFiles) }).map((item) => item.id)

test('files map to their area', () => {
  assert.deepEqual(areasOf('apps/web/src/main.tsx'), ['web', 'registry'])
  assert.deepEqual(areasOf('apps/web/vite.config.ts'), ['web'])
  assert.deepEqual(areasOf('supabase/functions/media/index.ts'), ['edge'])
  assert.deepEqual(areasOf('supabase/migrations/20260101000000_add_x.sql'), ['db'])
  assert.deepEqual(areasOf('powersync/sync-config.yaml'), ['db'])
  assert.deepEqual(areasOf('scripts/gate.mjs'), ['scripts'])
  assert.deepEqual(areasOf('tools/ui-inventory/ui_inventory/stale.py'), ['tools:ui-inventory', 'registry'])
  assert.deepEqual(areasOf('pnpm-lock.yaml'), ['web', 'ebook-templates', 'srs-reminder', 'edge', 'scripts'])
  for (const file of ['docs/plans/wbs.md', 'AGENTS.md', '.claude/settings.json', 'tools/arp-web/verify.py', '.github/workflows/ci.yml']) assert.deepEqual(areasOf(file), [], file)
})

// M24 (24.1t): the build prints warnings only; its file list was 227 of the gate's 298 log lines.
test('the web build of the gate prints warnings only', () => {
  const build = planGate(areasFor(['apps/web/src/a.tsx']), { webBuild: true }).find((item) => item.id === 'web-build')
  assert.deepEqual(build.args.slice(-2), ['--logLevel', 'warn'])
})

test('docs-only diff runs nothing', () => {
  assert.deepEqual(ids(['docs/plans/wbs.md', 'AGENTS.md']), [])
})

test('a frontend diff runs the web steps, the ALWAYS guard, and no database or full script tests', () => {
  assert.deepEqual(ids(['apps/web/src/features/decks/ui/a.tsx']), [
    'web-typecheck',
    'web-lint',
    'unit',
    'web-build',
    'web-bundle',
    'unit-affected-guard',
    'registry-validate',
  ])
  assert.ok(!ids(['apps/web/src/a.ts', 'scripts/gate.mjs']).includes('unit-affected-guard'))
})

test('a backend SQL diff runs the parity guards and test:db, no web typecheck or build', () => {
  assert.deepEqual(ids(['supabase/migrations/20260101000000_add_x.sql']), ['unit', 'db'])
})

test('an Edge Function diff runs only the edge checks', () => {
  assert.deepEqual(ids(['supabase/functions/media/core/x.ts']), ['edge-typecheck', 'edge-lint', 'edge-test'])
})

test('front and back end together run both, with one unit step', () => {
  const plan = ids(['apps/web/src/a.ts', 'supabase/migrations/20260101000000_add_x.sql'])
  assert.equal(plan.filter((id) => id === 'unit').length, 1)
  assert.ok(plan.includes('web-build') && plan.includes('db'))
})

test('scripts and Python tools run their own tests only', () => {
  assert.deepEqual(ids(['scripts/gate.mjs']), ['scripts'])
  assert.deepEqual(ids(['tools/defect-log/defect_log/model.py']), ['tool-defect-log'])
  assert.deepEqual(ids(['tools/ebook-art-gen/manifest_loader.py']), ['tool-ebook-art-gen'])
  assert.deepEqual(ids(['tools/ebook-pipeline/books.mjs']), ['tool-ebook-pipeline'])
})

test('no base means every area', () => {
  const plan = ids(null)
  for (const id of ['web-build', 'edge-lint', 'db', 'scripts', 'tool-ui-inventory', 'registry-validate']) assert.ok(plan.includes(id), id)
})

test('the base is passed to the unit step', () => {
  const unit = planGate(areasFor(['apps/web/src/a.ts']), { unitArgs: unitArgsFor({ all: false, found: { base: 'origin/main' } }) }).find((item) => item.id === 'unit')
  assert.deepEqual(unit.args, ['scripts/unit-affected.mjs', '--base', 'origin/main'])
  assert.equal(unit.label, 'unit tests by diff (web + edge)')
})

// --all is the one full run: `pnpm check` after it ran every test a second time (defect 2026-12-11-gate-all-and-check-take-4-minutes).
test('--all runs the whole unit suite, not the tests of the diff vs main', () => {
  const unit = planGate(areasFor(null), { unitArgs: unitArgsFor({ all: true, found: null }) }).find((item) => item.id === 'unit')
  assert.deepEqual(unit.args, ['scripts/unit-affected.mjs', '--all'])
  assert.equal(unit.label, 'unit tests: the whole suite (web + edge)')
  assert.deepEqual(unitArgsFor({ all: false, found: null }), [])
})

test('logic-only and test-only web diffs skip the build and the doctor', () => {
  for (const file of ['apps/web/src/features/study/domain/x.ts', 'apps/web/src/features/study/data/sql/a.sql', 'apps/web/src/features/study/hooks/use-x.ts', 'apps/web/src/features/study/stores/x.ts', 'apps/web/src/shared/lib/x.test.ts', 'apps/web/e2e/a.spec.ts']) {
    assert.equal(isLogicOnly(file), true, file)
  }
  assert.deepEqual(ids(['apps/web/src/features/study/domain/x.ts']), ['web-typecheck', 'web-lint', 'unit', 'unit-affected-guard', 'registry-validate'])
})

test('anything that can reach the bundle keeps the build and the doctor', () => {
  for (const file of ['apps/web/src/features/study/ui/x.tsx', 'apps/web/src/features/study/screens/x.tsx', 'apps/web/src/routes/_app/x.tsx', 'apps/web/src/shared/styles/x.css', 'apps/web/src/themes/studybloom/x.ts', 'apps/web/package.json', 'apps/web/vite.config.ts', 'package.json']) {
    assert.equal(webNeedsBuild([file]), true, file)
  }
  assert.equal(webNeedsBuild(['apps/web/src/features/study/domain/x.ts', 'apps/web/src/features/study/ui/x.tsx']), true)
  assert.equal(webNeedsBuild(null), true)
})

test('the bundle check and the doctor wait for the build; nothing else waits', () => {
  const steps = planGate(areasFor(null))
  for (const item of steps) assert.deepEqual(item.needs, item.id === 'web-bundle' ? ['web-build'] : [], item.id)
})

test('the next step is ready, heavy first, then plan order', () => {
  const steps = planGate(areasFor(null))
  assert.equal(nextReady(steps, new Set()).id, 'unit')
  assert.equal(nextReady(steps.filter((item) => !item.heavy), new Set()).id, 'web-typecheck')
  const afterBuild = steps.filter((item) => item.id === 'web-bundle' || item.id === 'web-lint')
  assert.equal(nextReady(afterBuild, new Set()).id, 'web-lint')
  assert.equal(nextReady(afterBuild, new Set(['web-build'])).id, 'web-lint')
  assert.equal(nextReady(afterBuild.filter((item) => item.id === 'web-bundle'), new Set()), undefined)
})

// Defect 2026-12-09-unit-timeouts-under-parallel-gate-recur: the unit tests ran beside the build and the lint, and tests that take 5 s alone timed out.
test('the Vitest runs, the build and the lint share the CPU group; light steps stay outside it', () => {
  const expected = new Map([
    [null, ['ebook-layout', 'ebook-templates-test', 'srs-reminder-test', 'unit', 'web-build', 'web-lint']],
    ['apps/web/src/features/decks/ui/deck-detail-view.tsx', ['unit', 'web-build', 'web-lint']],
  ])
  for (const [file, ids] of expected) {
    const steps = planGate(areasFor(file === null ? null : [file]), { unitArgs: [] })
    const grouped = steps.filter((item) => item.group === CPU_GROUP).map((item) => item.id).sort()
    assert.deepEqual(grouped, ids, String(file))
    for (const item of steps) if (!grouped.includes(item.id)) assert.equal(item.group, null, item.id)
  }
})

test('with 3 jobs the unit tests never run at the same time as the build or the lint, while light steps still run beside them', () => {
  const pending = planGate(areasFor(null), { unitArgs: ['--all'] })
  const passed = new Set()
  const busyGroups = new Set()
  const running = []
  const overlaps = []
  let sideBySide = 0
  while (pending.length > 0 || running.length > 0) {
    for (;;) {
      if (running.length >= 3) break
      const item = nextReady(pending, passed, busyGroups)
      if (item === undefined) break
      pending.splice(pending.indexOf(item), 1)
      if (item.group !== null) busyGroups.add(item.group)
      const cpuRunning = running.filter((other) => other.group === CPU_GROUP)
      if (item.group === CPU_GROUP && cpuRunning.length > 0) overlaps.push(`${item.id} + ${cpuRunning.map((other) => other.id).join(', ')}`)
      if (item.group === null && cpuRunning.length > 0) sideBySide += 1
      if (item.group === CPU_GROUP && running.length > 0) sideBySide += 1
      running.push(item)
    }
    const done = running.shift()
    if (done === undefined) break
    if (done.group !== null) busyGroups.delete(done.group)
    passed.add(done.id)
  }
  assert.deepEqual(overlaps, [])
  assert.equal(pending.length, 0)
  assert.ok(sideBySide > 0)
})

test('a step whose group is busy waits; the others are still ready', () => {
  const steps = planGate(areasFor(null))
  const busy = new Set([CPU_GROUP])
  const ready = nextReady(steps, new Set(), busy)
  assert.equal(ready.group, null)
  const cpuOnly = steps.filter((item) => item.group === CPU_GROUP)
  assert.equal(nextReady(cpuOnly, new Set(), busy), undefined)
  assert.equal(nextReady(cpuOnly, new Set()).id, 'unit')
})

test('the web area has no Astryx doctor step any more (M24, ADR 0006)', () => {
  const all = planGate(areasFor(null), { webBuild: true })
  assert.equal(all.some((item) => item.id === 'astryx-check' || item.args.includes('astryx:check')), false)
})

// 24.2x: the route samples and the screen registry feed the whole-site verify-screen list (ui_inventory routes) and the check that every sample id
// is in the seed its flags load (scripts/verify-screen.test.mjs); a diff of them alone ran nothing.
test('a diff of docs/screens/*.yaml runs the ui-inventory, qa-artifacts and verify-screen tests', () => {
  assert.deepEqual(areasOf('docs/screens/route-samples.yaml'), ['tools:ui-inventory', 'tools:qa-artifacts', 'verify-screen', 'registry'])
  assert.deepEqual(areasOf('docs/screens/screens.yaml'), ['tools:ui-inventory', 'tools:qa-artifacts', 'verify-screen', 'registry'])
  // The baseline of data states without a recipe (M24 P0): tools/ui-inventory/tests/test_recipes.py compares it with the registry.
  assert.deepEqual(areasOf('docs/screens/state-recipes-baseline.json'), ['tools:ui-inventory', 'tools:qa-artifacts', 'verify-screen', 'registry'])
  assert.deepEqual(areasOf('docs/screens/README.md'), [])
  assert.deepEqual(areasOf('docs/screens/sub/x.yaml'), [])
  assert.deepEqual(ids(['docs/screens/route-samples.yaml']), ['verify-screen', 'tool-qa-artifacts', 'tool-ui-inventory', 'registry-validate'])
  const verify = planGate(areasFor(['docs/screens/route-samples.yaml'])).find((item) => item.id === 'verify-screen')
  assert.equal(verify.command, 'node')
  assert.ok(verify.args.includes('scripts/verify-screen.test.mjs'), verify.args.join(' '))
  assert.ok(verify.args.includes('scripts/verify-screen-error-state.test.mjs'), verify.args.join(' '))
})

test('the scripts step runs every scripts/*.test.mjs, so a new test file is never left out; verify-screen does not run twice', () => {
  const plan = planGate(areasFor(['scripts/gate.mjs', 'docs/screens/route-samples.yaml']))
  const scripts = plan.find((item) => item.id === 'scripts')
  assert.equal(scripts.command, 'node')
  for (const file of ['scripts/gate.test.mjs', 'scripts/verify-screen.test.mjs', 'scripts/verify-screen-error-state.test.mjs', 'scripts/stories-seed.test.mjs']) assert.ok(scripts.args.includes(file), file)
  assert.equal(plan.some((item) => item.id === 'verify-screen'), false)
})

// Guard of defect 2026-12-11-gate-skips-qa-artifacts-on-its-inputs: the real-repo test of tools/qa-artifacts checks docs/qa and its generated views
// against every file the tool reads, but only a diff of tools/qa-artifacts/ ran it, so new registry states left docs/_generated/qa/coverage.md stale
// under a green gate. The inputs are read from the tool's own constants, so a new input path it starts reading is caught here.
test('a diff of any file tools/qa-artifacts reads runs its tests', () => {
  const read = (file) => readFileSync(new URL(`../tools/qa-artifacts/qa_artifacts/${file}`, import.meta.url), 'utf8')
  const constant = (source, name) => {
    const found = new RegExp(`^${name} = (?:[A-Z_]+ \\+ )?"([^"]+)"`, 'm').exec(source)
    assert.ok(found, `${name} not found`)
    return found[1]
  }
  const model = read('model.py')
  const parity = read('parity.py')
  const specDocs = [.../^SPEC_DOCS = \[([^\]]*)\]/m.exec(parity)[1].matchAll(/"([^"]+)"/g)].map((match) => match[1])
  assert.ok(specDocs.length > 0, 'SPEC_DOCS not found')
  const samples = [
    `${constant(model, 'QA_DIR')}/test-cases/x/a.yaml`,
    `${constant(model, 'INVENTORY_DIR')}/screen-states.yaml`,
    constant(model, 'TASK_GLOB').replace('*', 'x'),
    `${constant(parity, 'REGISTER_DIR')}/x.yaml`,
    ...specDocs,
  ]
  for (const file of samples) assert.ok(areasOf(file).includes('tools:qa-artifacts'), `${file}: ${areasOf(file).join(', ')}`)
  assert.ok(ids(['docs/qa/batches/batches.yaml']).includes('tool-qa-artifacts'))
  assert.deepEqual(areasOf('docs/plans/wbs.md'), [])
})

// Same defect, sibling: tools/ui-inventory/tests/test_tasks.py validates the task template of docs/tasks (TASKS_DIR in tasks.py) on the real registry.
test('a diff of a screen-registry task file runs the ui-inventory tests', () => {
  const source = readFileSync(new URL('../tools/ui-inventory/ui_inventory/tasks.py', import.meta.url), 'utf8')
  const dir = /^TASKS_DIR = '([^']+)'/m.exec(source)?.[1]
  assert.equal(dir, 'docs/tasks')
  assert.deepEqual(areasOf(`${dir}/_template.yaml`), ['tools:ui-inventory'])
})

// Guard of defect 2026-12-12-registry-validate-red-on-main-unseen: `ui_inventory validate` was red on main for days because no gate step ran it on the
// real registry (the ui-inventory unittests build their own registry in a temp folder). It reads the registry, every source and test file of apps/web/src
// (route files, screens, overlays, the impl and tests it names, the messages a screen shows), the WBS task files and the product docs it cites.
test('a diff of any file ui_inventory validate reads runs validate on the real registry', () => {
  const source = readFileSync(new URL('../tools/ui-inventory/ui_inventory/validate.py', import.meta.url), 'utf8')
  const webSrc = /^WEB_SRC = Path\('([^']+)'\)/m.exec(source)?.[1]
  assert.equal(webSrc, 'apps/web/src')
  const wbsTasks = /\(root \/ '([^']+)'\)\.glob\('\*\.yaml'\)/.exec(source)?.[1]
  assert.equal(wbsTasks, 'docs/implementation/wbs/tasks')
  const samples = [
    `${webSrc}/routes/_app/decks.tsx`,
    `${webSrc}/features/decks/ui/deck-detail-view.tsx`,
    `${webSrc}/features/decks/domain/deck-list-model.ts`,
    `${webSrc}/features/decks/screens/deck-detail-screen.test.tsx`,
    `${webSrc}/l10n/messages/decks.ts`,
    `${wbsTasks}/wp-1.yaml`,
    'docs/screens/screen-states.yaml',
    'docs/product/business-rules.md',
    'tools/ui-inventory/ui_inventory/validate.py',
  ]
  for (const file of samples) assert.ok(areasOf(file).includes('registry'), `${file}: ${areasOf(file).join(', ')}`)
  for (const file of ['apps/web/e2e/a.spec.ts', 'apps/web/package.json', 'docs/plans/wbs.md', 'scripts/gate.mjs']) assert.equal(areasOf(file).includes('registry'), false, file)
  const step = planGate(areasFor([`${webSrc}/features/decks/ui/deck-detail-view.tsx`])).find((item) => item.id === 'registry-validate')
  assert.deepEqual([step.command, ...step.args], ['python3', '-m', 'ui_inventory', 'validate'])
  assert.deepEqual(step.env, { PYTHONPATH: 'tools/ui-inventory' })
  assert.deepEqual(step.needs, [])
  assert.equal(planGate(areasFor([`${webSrc}/a.ts`])).filter((item) => item.id === 'tool-ui-inventory').length, 0)
})

// Defect 2026-12-12-gate-spawn-fails-on-windows: every pnpm step failed in 0.0 s on Windows (spawn ENOENT), and with --jobs 1 the reason was never printed.
test('a pnpm step of the gate really runs (pnpm.cmd on Windows)', async () => {
  const result = await runStep({ id: 'pnpm', label: 'pnpm --version', command: 'pnpm', args: ['--version'], env: {} }, false)
  assert.equal(result.status, 0, result.output)
  assert.match(result.output.trim(), /^\d+\.\d+\.\d+/)
})

test('a python3 step of the gate really runs (python on Windows)', async () => {
  const result = await runStep({ id: 'python', label: 'python3 --version', command: 'python3', args: ['--version'], env: {} }, false)
  assert.equal(result.status, 0, result.output)
  assert.match(result.output, /Python 3\./)
})

test('a step that cannot start says why, live mode included', async (t) => {
  const missing = join(import.meta.dirname, 'no-such-folder-for-the-gate')
  const item = { id: 'x', label: 'x', command: 'pnpm', args: ['--version'], env: {} }
  const collected = await runStep(item, false, { cwd: missing })
  assert.equal(collected.status, 1)
  assert.match(collected.output, /Gate step could not start: pnpm --version: .*ENOENT/)

  const written = []
  t.mock.method(process.stderr, 'write', (text) => { written.push(String(text)); return true })
  const live = await runStep(item, true, { cwd: missing })
  t.mock.restoreAll()
  assert.equal(live.status, 1)
  assert.match(written.join(''), /Gate step could not start: pnpm --version: .*ENOENT/)
})

test('a diff in packages/ebook-templates runs ebook-templates checks and web build/bundle (WBS-EBK-FND-01)', () => {
  for (const file of [
    'packages/ebook-templates/src/volumes/korean-general/book-1/styles/palette.css',
    'packages/ebook-templates/src/core/kit/contract.ts',
    'packages/ebook-templates/src/volumes/registry.ts',
  ]) {
    assert.deepEqual(areasOf(file), ['ebook-templates', 'web'], file)
    const plan = ids([file])
    for (const id of ['ebook-templates-typecheck', 'ebook-templates-lint', 'ebook-templates-test', 'web-typecheck', 'web-lint', 'unit', 'web-build', 'web-bundle']) {
      assert.ok(plan.includes(id), `${file} should run ${id}`)
    }
  }
  assert.equal(webNeedsBuild(['packages/ebook-templates/tests/schema.test.ts']), false)
  assert.equal(webNeedsBuild(['packages/ebook-templates/src/volumes/korean-general/book-1/styles/palette.css']), true)
  const allPlan = ids(null)
  assert.ok(allPlan.includes('ebook-templates-test'))
})

test('ebook components and the reading rules run the layout guard; a web screen does not', () => {
  assert.ok(ids(['packages/ebook-templates/src/series/korean-general/kit.tsx']).includes('ebook-layout'))
  assert.ok(ids(['tools/ebook-pipeline/reading-rules.mjs']).includes('ebook-layout'))
  assert.ok(!ids(['apps/web/src/features/decks/ui/deck-detail-view.tsx']).includes('ebook-layout'))
})

test('a diff in packages/srs-reminder runs its own checks, the web checks and the edge tests (M41 41.1)', () => {
  for (const file of ['packages/srs-reminder/src/reminder-plan.ts', 'packages/srs-reminder/tests/zone-parity.test.ts']) {
    assert.deepEqual(areasOf(file), ['srs-reminder', 'web', 'edge'], file)
    const ids = planGate(areasFor([file]), { webBuild: webNeedsBuild([file]) }).map((planned) => planned.id)
    for (const id of ['srs-reminder-typecheck', 'srs-reminder-lint', 'srs-reminder-test', 'web-typecheck', 'edge-typecheck', 'unit']) assert.ok(ids.includes(id), `${file}: ${id}`)
    assert.ok(!ids.includes('web-build'), `${file}: the engine holds no markup, typecheck covers the web side`)
  }
})
