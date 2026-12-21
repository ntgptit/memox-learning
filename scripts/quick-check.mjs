#!/usr/bin/env node
/**
 * Fast checks while editing apps/web (not a replacement for `pnpm gate`, which still runs once before merge).
 *
 *   node scripts/quick-check.mjs                     tiers 0 and 1 on the files changed vs the base branch (committed, working tree, untracked)
 *   node scripts/quick-check.mjs --tier 2            adds tier 2: feature tests of the changed folders (and related tests for shared code)
 *   node scripts/quick-check.mjs <files…>            check exactly these repo-relative files instead of the diff
 *   node scripts/quick-check.mjs --list              print the plan, run nothing
 *   node scripts/quick-check.mjs --base <ref>        compare with another base
 *
 * Tier 0: oxlint on the changed files + the structure check + the UI rules (check-ui, DESIGN.md) (about 1 s).
 * Tier 1: `tsc -b` (about 6 s).
 * Tier 2: Vitest for each changed feature folder, `vitest related` for changed shared/app/infrastructure files.
 * Every step runs even when an earlier one fails, so one run reports everything; the exit code is 1 if any step failed.
 */
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { changedSince, findBase } from './e2e-affected.mjs'
import { commandSpec } from './spawn-command.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const WEB = 'apps/web'
const SRC = `${WEB}/src/`
const GENERATED = new Set([`${SRC}app/routeTree.gen.ts`])

/** Changed TypeScript sources of apps/web that still exist: the files tier 0 lints. Paths come back relative to apps/web. */
export function changedWebSources(changedFiles, exists = () => true) {
  const sources = changedFiles.filter((file) => file.startsWith(SRC) && /\.tsx?$/.test(file) && !file.endsWith('.d.ts') && !GENERATED.has(file) && exists(file))
  return sources.map((file) => file.slice(WEB.length + 1))
}

/** Splits changed sources (relative to apps/web) into feature folders, whose tests run as a folder, and other files, which go through `vitest related`. */
export function splitTestTargets(sources) {
  const folders = new Set()
  const related = []
  for (const file of sources) {
    const feature = /^(src\/features\/[^/]+)\//.exec(file)
    if (feature === null) related.push(file)
    if (feature !== null) folders.add(feature[1])
  }
  return { folders: [...folders].sort(), related }
}

/**
 * Builds the steps to run. A step is { id, tier, label, args, cwd?, env? } where `args` is a command line for `pnpm exec` (or `node` when `node` is true).
 * Returns [] when nothing in apps/web changed.
 */
export function planQuickCheck({ sources, tier = 1 }) {
  if (sources.length === 0) return []
  const steps = [
    { id: 'lint', tier: 0, label: `oxlint (${sources.length} file(s))`, args: ['oxlint', '--deny-warnings', ...sources] },
    { id: 'structure', tier: 0, label: 'structure check', node: true, args: ['../../scripts/check-structure.mjs'] },
    { id: 'ui-rules', tier: 0, label: 'UI rules (check-ui)', node: true, args: ['../../scripts/check-ui.mjs'] },
    { id: 'typecheck', tier: 1, label: 'tsc -b', args: ['tsc', '-b'] },
  ]
  if (tier >= 2) {
    const { folders, related } = splitTestTargets(sources)
    if (folders.length > 0) steps.push({ id: 'feature-tests', tier: 2, label: `feature tests (${folders.join(', ')})`, args: ['vitest', 'run', '--passWithNoTests', ...folders] })
    if (related.length > 0) steps.push({ id: 'related-tests', tier: 2, label: `related tests (${related.length} file(s))`, args: ['vitest', 'related', '--run', '--passWithNoTests', ...related] })
  }
  return steps.filter((step) => step.tier <= tier)
}

/** Reads the value of `--flag value`, or undefined. */
function optionValue(argv, flag) {
  const index = argv.indexOf(flag)
  if (index === -1) return undefined
  return argv[index + 1]
}

/** Runs one step in apps/web and returns { id, label, seconds, status }. */
function runStep(step) {
  const started = Date.now()
  const command = step.node === true ? 'node' : 'pnpm'
  const args = step.node === true ? step.args : ['exec', ...step.args]
  console.log(`\n> ${step.label}`)
  const spec = commandSpec(command, args)
  const status = spawnSync(spec.command, spec.args, { cwd: resolve(ROOT, WEB), stdio: 'inherit', env: { ...process.env, ...step.env }, shell: spec.shell }).status ?? 1
  return { id: step.id, label: step.label, seconds: (Date.now() - started) / 1000, status }
}

function main() {
  const argv = process.argv.slice(2)
  const tier = Number(optionValue(argv, '--tier') ?? 1)
  if (![0, 1, 2].includes(tier)) {
    console.error('quick-check: --tier must be 0, 1 or 2')
    return 2
  }
  const valueFlags = new Set(['--tier', '--base'])
  const explicit = argv.filter((arg, index) => !arg.startsWith('--') && !valueFlags.has(argv[index - 1]))

  let changedFiles = explicit
  if (explicit.length === 0) {
    const found = findBase(optionValue(argv, '--base'))
    if (found === null) {
      console.error('quick-check: no base branch to compare with; pass the files to check, or --base <ref>')
      return 2
    }
    changedFiles = changedSince(found.mergeBase)
    console.log(`Base ${found.base}: ${changedFiles.length} changed file(s)`)
  }

  const sources = changedWebSources(changedFiles, (file) => existsSync(resolve(ROOT, file)))
  const steps = planQuickCheck({ sources, tier })
  if (steps.length === 0) {
    console.log('quick-check: no apps/web source changed, nothing to run.')
    return 0
  }
  console.log(`quick-check: ${steps.length} step(s), tier ${tier}, ${sources.length} source file(s)`)
  if (argv.includes('--list')) {
    for (const step of steps) console.log(`  [tier ${step.tier}] ${step.label}`)
    return 0
  }

  const results = steps.map(runStep)
  console.log('\nquick-check summary')
  for (const result of results) console.log(`  ${result.status === 0 ? 'ok  ' : 'FAIL'} ${result.seconds.toFixed(1).padStart(5)} s  ${result.label}`)
  const failed = results.filter((result) => result.status !== 0)
  if (failed.length > 0) console.log(`\n${failed.length} step(s) failed. This is not the merge gate: run \`pnpm gate\` once before merging.`)
  return failed.length > 0 ? 1 : 0
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main())
