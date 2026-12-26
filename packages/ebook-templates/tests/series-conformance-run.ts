import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve, sep } from 'node:path'

import { isWebProductionSource } from './architecture-guard-scan.ts'
import { type GuardContext, type SeriesConformanceScan, collectSeriesConformance } from './series-conformance-checks.ts'
import { addedSince, applyExceptions, baselineCeiling, compareTotals, compareWithBaseline, countByPath, overgrownBookFiles, totalsBySeries, unregisteredSeries, validateExceptions } from './series-conformance-compare.ts'
import { ABSOLUTE_RULE_IDS, ARCHITECTURE_RULE_IDS, SERIES_RULE_IDS, type SeriesConformanceConfig, type SeriesRuleId, type SeriesViolations } from './series-conformance-types.ts'

const BASE_REF = 'origin/main'
const NO_BASE = `no git, or no ${BASE_REF} to compare with`
export const UPDATE_COMMAND = 'pnpm --filter @memox/ebook-templates run guard --update-baseline'
const WEB_SRC = 'apps/web/src'
const APP_CSS = `${WEB_SRC}/index.css`
const ADR_DIR = 'docs/architecture/decisions'
/** The series whose every volume is a palette: under the rules of ADR-0014 and ADR-0015 it holds no finding, with or without a baseline. */
const ZERO_SERIES = ['korean-general']

const TITLES = {
  tree: 'finds the series of this package',
  layout: 'keeps every file in a place a book may use (no baseline, no exception)',
  config: 'can read what the rules are checked against: one prefix per series, the strategy slots of Core, the light schemes of the app',
  exceptions: 'accepts an exception only with a known rule that takes one, a path that still breaks it, a reason and an existing ADR',
  absolute: 'breaks none of the rules that take no baseline and no exception',
  baseline: 'has no finding beyond the baseline (fix it, move it into the series, or add an exception with an ADR)',
  'stale-baseline': `keeps the baseline as small as the code: run \`${UPDATE_COMMAND}\` after removing a finding`,
  main: 'adds no finding to the ones main had when this branch left it, whatever the baseline and the exceptions of this branch say',
  'new-series': 'starts no series that main does not know: a new series is registered on main first, by a change of its own',
  'file-length': 'lets no file of a series, a volume, the blocks or the strategies of Core grow past 300 lines, or past the length main had if that was longer',
  'zero-series': `keeps at zero the series every volume of which is a palette (${ZERO_SERIES.join(', ')})`,
  update: 'rewrites the baseline: counts may move between the files of a series, the total of a series never grows, and a rule the file does not list yet starts from what main holds under it',
} as const

export type GuardCheck = keyof typeof TITLES

export interface GuardFailure {
  readonly check: GuardCheck
  readonly title: string
  readonly lines: readonly string[]
}

export interface GuardRun {
  readonly failures: readonly GuardFailure[]
  /** The checks that did not run, each with the reason. */
  readonly skipped: readonly string[]
  readonly summary: string
}

type Counts = SeriesConformanceConfig['baseline']

type BranchPoint =
  | { readonly state: 'found'; readonly scan: SeriesConformanceScan; readonly exceptions: SeriesConformanceConfig['exceptions']; readonly registered: readonly string[] }
  | { readonly state: 'none' }

const countsOf = (violations: SeriesViolations): Counts => Object.fromEntries(SERIES_RULE_IDS.map((rule) => [rule, countByPath(violations[rule])])) as Counts
const isAbsolute = (rule: string): boolean => (ABSOLUTE_RULE_IDS as readonly string[]).includes(rule)
const ruleOf = (line: string): string => line.slice(0, line.indexOf(': '))

/** What the rules of ADR-0011 read outside the package, from the tree that is judged. */
function readContext(repoRoot: string): { context: GuardContext; problems: string[] } {
  const webRoot = join(repoRoot, WEB_SRC)
  const webFiles = !existsSync(webRoot)
    ? []
    : readdirSync(webRoot, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => relative(repoRoot, join(entry.parentPath, entry.name)).split(sep).join('/'))
        .filter(isWebProductionSource)
        .map((rel) => ({ rel, text: readFileSync(join(repoRoot, rel), 'utf8') }))
  const appCss = existsSync(join(repoRoot, APP_CSS)) ? readFileSync(join(repoRoot, APP_CSS), 'utf8') : ''
  const variant = /@custom-variant dark \(([^;]+)\);/.exec(appCss)?.[1] ?? ''
  const lightSchemes = [...new Set([...variant.matchAll(/\.(scheme-[\w-]+) \*/g)].map((match) => match[1]!))]
  const problems = lightSchemes.includes('scheme-paper') ? [] : [`${APP_CSS}: the schemes its dark variant leaves light could not be read (scheme-paper is not among them); the .dark rules of the books are checked against them`]
  return { context: { webFiles, lightSchemes }, problems }
}

/** The guard of this checkout, run on the source tree this branch left main with, under the exceptions main had then. */
function scanBranchPoint(repoRoot: string, pkgRoot: string, classPrefix: SeriesConformanceConfig['classPrefix'], lightSchemes: readonly string[]): BranchPoint {
  const git = (...args: string[]) => spawnSync('git', args, { cwd: repoRoot, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const mergeBase = git('merge-base', 'HEAD', BASE_REF)
  if (mergeBase.status !== 0) return { state: 'none' }
  const from = mergeBase.stdout.trim()
  const pkg = relative(repoRoot, pkgRoot).split(sep).join('/')
  const root = mkdtempSync(join(tmpdir(), 'series-conformance-base-'))
  try {
    const archive = spawnSync('git', ['archive', '--format=tar', from, `${pkg}/src`], { cwd: repoRoot, maxBuffer: 256 * 1024 * 1024 })
    if (archive.status !== 0) return { state: 'none' }
    if (spawnSync('tar', ['-x', '-C', root], { input: archive.stdout }).status !== 0) return { state: 'none' }
    const before = git('show', `${from}:${pkg}/series-conformance.json`)
    const configBefore = before.status === 0 ? (JSON.parse(before.stdout) as SeriesConformanceConfig) : null
    return {
      state: 'found',
      // The web sources of main are not read: the rule that looks at them takes no baseline, so nothing of main can excuse a finding.
      scan: collectSeriesConformance(join(root, pkg), classPrefix, { webFiles: [], lightSchemes }),
      exceptions: configBefore?.exceptions ?? [],
      registered: Object.keys(configBefore?.classPrefix ?? {}),
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

function load(pkgRoot: string) {
  const repoRoot = resolve(pkgRoot, '../..')
  const configFile = join(pkgRoot, 'series-conformance.json')
  const config = JSON.parse(readFileSync(configFile, 'utf8')) as SeriesConformanceConfig
  const { context, problems } = readContext(repoRoot)
  const scan = collectSeriesConformance(pkgRoot, config.classPrefix, context)
  const afterExceptions = applyExceptions(scan.violations, config.exceptions)
  const actual = countsOf(afterExceptions)
  const known = SERIES_RULE_IDS.reduce((sum, rule) => sum + afterExceptions[rule].length, 0)
  return {
    repoRoot,
    configFile,
    config,
    scan,
    afterExceptions,
    actual,
    contextProblems: problems,
    branchPoint: scanBranchPoint(repoRoot, pkgRoot, config.classPrefix, context.lightSchemes),
    summary: `${String(SERIES_RULE_IDS.length)} rules, ${String(scan.fileCount)} files, ${String(known)} findings in all`,
  }
}

/** Every check of the guard on the tree of `pkgRoot` (the folder of the package, two levels under the root of the repository). */
export function runSeriesConformance(pkgRoot: string): GuardRun {
  const { repoRoot, config, scan, afterExceptions, actual, contextProblems, branchPoint, summary } = load(pkgRoot)
  const failures: GuardFailure[] = []
  const check = (id: GuardCheck, lines: readonly string[]) => {
    if (lines.length > 0) failures.push({ check: id, title: TITLES[id], lines })
  }
  const adrDir = join(repoRoot, ADR_DIR)
  const adrExists = (adr: string) => existsSync(adrDir) && readdirSync(adrDir).some((name) => name.startsWith(`${adr}-`) && name.endsWith('.md'))

  check('tree', scan.series.size === 0 ? [`${relative(repoRoot, pkgRoot).split(sep).join('/')}/src/volumes: no series found; the guard has nothing to judge`] : [])
  check('layout', scan.layout)
  check('config', [...contextProblems, ...scan.problems])
  check('exceptions', validateExceptions(config.exceptions, scan.violations, adrExists))
  check('absolute', ABSOLUTE_RULE_IDS.flatMap((rule) => scan.violations[rule].map((message) => `${rule}: ${message}`)))

  const { worse, stale } = compareWithBaseline(actual, config.baseline)
  check(
    'baseline',
    worse
      .filter((line) => !isAbsolute(ruleOf(line)))
      .flatMap((line) => {
        const [rule, path] = line.split(': ')
        return [line, ...afterExceptions[rule as SeriesRuleId].filter((message) => message.startsWith(`${path ?? ''}: `)).map((message) => `    ${message}`)]
      }),
  )
  check('stale-baseline', stale)

  const skipped: string[] = []
  if (branchPoint.state === 'found') {
    check('main', addedSince(scan.violations, branchPoint.scan.violations, branchPoint.exceptions).filter((line) => !isAbsolute(ruleOf(line))))
    check('new-series', unregisteredSeries([...scan.series.keys()], [...branchPoint.scan.series.keys()], branchPoint.registered))
    check('file-length', overgrownBookFiles(scan.sizes, branchPoint.scan.sizes))
  } else {
    for (const id of ['main', 'new-series', 'file-length'] as const) skipped.push(`${id}: ${NO_BASE}; not checked: ${TITLES[id]}`)
  }

  const seriesRules = SERIES_RULE_IDS.filter((rule) => !(ARCHITECTURE_RULE_IDS as readonly string[]).includes(rule))
  const zeroSeries = new RegExp(`^src/(?:series|volumes)/(?:${ZERO_SERIES.join('|')})/`)
  check('zero-series', seriesRules.flatMap((rule) => afterExceptions[rule].filter((message) => zeroSeries.test(message)).map((message) => `${rule}: ${message}`)))

  return { failures, skipped, summary }
}

export interface FindingFilter {
  readonly rule?: string
  /** The folder of a series under src/series and src/volumes, or `core`. */
  readonly series?: string
}

/** What `--list` prints: every finding the tree holds after the exceptions, one per line as `<rule>\t<finding>`, in the order of the rules. */
export function listFindings(pkgRoot: string, filter: FindingFilter = {}): string[] {
  const { rule, series } = filter
  if (rule !== undefined && !(SERIES_RULE_IDS as readonly string[]).includes(rule)) throw new Error(`unknown rule "${rule}"; the rules are ${SERIES_RULE_IDS.join(', ')}`)
  const owner = series === undefined ? null : series === 'core' ? /^src\/core\// : new RegExp(`^src/(?:series|volumes)/${series.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[/:]`)
  const { afterExceptions } = load(pkgRoot)
  return SERIES_RULE_IDS.filter((id) => rule === undefined || id === rule).flatMap((id) =>
    afterExceptions[id]
      .filter((message) => owner === null || owner.test(message))
      .map((message) => `${id}\t${message.replace(/\s*\n\s*/g, ' ')}`)
      .sort((a, b) => a.localeCompare(b)),
  )
}

/** Rewrites the baseline of series-conformance.json from the tree, unless that would let a series hold more than it did. */
export function updateSeriesBaseline(pkgRoot: string): GuardRun & { readonly written: boolean } {
  const { configFile, config, actual, branchPoint, summary } = load(pkgRoot)
  const onMain = branchPoint.state === 'found' ? countsOf(applyExceptions(branchPoint.scan.violations, branchPoint.exceptions)) : null
  const { ceiling, unseeded } = baselineCeiling(config.baseline, onMain)
  const lines = [
    ...unseeded.map((rule) => `${rule}: a rule new to the baseline takes its first numbers from the tree of ${BASE_REF}, which could not be read (${NO_BASE})`),
    ...compareTotals(totalsBySeries(actual), ceiling).map((line) => `${line} (a baseline never grows: fix the finding, or add an exception with an ADR)`),
  ]
  if (lines.length > 0) return { failures: [{ check: 'update', title: TITLES.update, lines }], skipped: [], summary, written: false }
  writeFileSync(configFile, `${JSON.stringify({ ...config, baseline: actual }, null, 2)}\n`)
  return { failures: [], skipped: [], summary, written: true }
}
