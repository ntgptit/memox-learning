import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { type SeriesConformanceScan, collectSeriesConformance } from './series-conformance-checks.ts'
import { addedSince, applyExceptions, baselineCeiling, compareTotals, compareWithBaseline, countByPath, overgrownBookFiles, totalsBySeries, unregisteredSeries, validateExceptions } from './series-conformance-compare.ts'
import { checkPrefixRegistry } from './series-conformance-rules.ts'
import { SERIES_RULE_IDS, type SeriesConformanceConfig, type SeriesViolations } from './series-conformance-types.ts'

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = resolve(pkgRoot, '../..')
const configFile = join(pkgRoot, 'series-conformance.json')
const updateBaseline = process.env.UPDATE_EBOOK_SERIES_BASELINE === '1'

const config = JSON.parse(readFileSync(configFile, 'utf8')) as SeriesConformanceConfig
const scan = collectSeriesConformance(pkgRoot, config.classPrefix)
const afterExceptions = applyExceptions(scan.violations, config.exceptions)
const actual = Object.fromEntries(SERIES_RULE_IDS.map((rule) => [rule, countByPath(afterExceptions[rule])])) as SeriesConformanceConfig['baseline']

type BranchPoint =
  | { state: 'found'; scan: SeriesConformanceScan; exceptions: SeriesConformanceConfig['exceptions']; registered: readonly string[] }
  | { state: 'no git, or no origin/main to compare with' }

const BASE_REF = 'origin/main'

/** The guard of this checkout, run on the source tree this branch left main with, under the exceptions main had then. */
function scanBranchPoint(): BranchPoint {
  const git = (...args: string[]) => spawnSync('git', args, { cwd: repoRoot, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const mergeBase = git('merge-base', 'HEAD', BASE_REF)
  if (mergeBase.status !== 0) return { state: 'no git, or no origin/main to compare with' }
  const from = mergeBase.stdout.trim()
  const root = mkdtempSync(join(tmpdir(), 'series-conformance-base-'))
  try {
    const archive = spawnSync('git', ['archive', '--format=tar', from, 'packages/ebook-templates/src'], { cwd: repoRoot, maxBuffer: 256 * 1024 * 1024 })
    if (archive.status !== 0) return { state: 'no git, or no origin/main to compare with' }
    if (spawnSync('tar', ['-x', '-C', root], { input: archive.stdout }).status !== 0) return { state: 'no git, or no origin/main to compare with' }
    const before = git('show', `${from}:packages/ebook-templates/series-conformance.json`)
    const configBefore = before.status === 0 ? (JSON.parse(before.stdout) as SeriesConformanceConfig) : null
    return {
      state: 'found',
      scan: collectSeriesConformance(join(root, 'packages/ebook-templates'), config.classPrefix),
      exceptions: configBefore?.exceptions ?? [],
      registered: Object.keys(configBefore?.classPrefix ?? {}),
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

const branchPoint = scanBranchPoint()

const adrDir = join(repoRoot, 'docs/architecture/decisions')

function adrExists(adr: string): boolean {
  return existsSync(adrDir) && readdirSync(adrDir).some((name) => name.startsWith(`${adr}-`) && name.endsWith('.md'))
}

function emptyViolations(): SeriesViolations {
  return Object.fromEntries(SERIES_RULE_IDS.map((rule) => [rule, [] as string[]])) as SeriesViolations
}

/** ADR-0014: a volume is a table of tokens and every drawing lives in its series, from the first volume of the series on. */
describe('series conformance (ADR-0014)', () => {
  it('finds the series of this package', () => {
    expect([...scan.series.keys()].sort()).toEqual(expect.arrayContaining(['korean-general', 'korean-grammar-in-use', 'sejong', 'topik']))
    expect(scan.layout).toEqual([])
  })

  it('declares one prefix per series, and no two owners share one', () => {
    expect(scan.problems).toEqual([])
    expect(checkPrefixRegistry(['demo', 'other'], { demo: 'demo-' })).toHaveLength(1)
    expect(checkPrefixRegistry(['demo'], { demo: 'demo-', soon: 'soon-' })).toEqual([])
    expect(checkPrefixRegistry(['demo'], { demo: 'demo-', soon: 'demo-' })).toHaveLength(1)
    expect(checkPrefixRegistry(['demo'], { demo: 'eb-' })).toHaveLength(1)
    expect(checkPrefixRegistry(['demo'], { demo: 'demo' })).toHaveLength(1)
    expect(checkPrefixRegistry(['demo', 'other'], { demo: 'dm-', other: 'dm-' })).toHaveLength(1)
    expect(checkPrefixRegistry(['demo', 'other'], { demo: 'demo-', other: 'oth-' })).toEqual([])
  })

  it('accepts an exception only with a known rule, a path that still breaks it, a reason and an existing ADR', () => {
    expect(validateExceptions(config.exceptions, scan.violations, adrExists)).toEqual([])

    const found = { ...emptyViolations(), 'volume-files': ['src/volumes/demo/vol-1/sheet/profile.ts: a volume holds only …'] }
    const ok = { rule: 'volume-files', path: 'src/volumes/demo/vol-1/sheet/profile.ts', adr: '0014', reason: 'Trang luyện viết nét chữ cần hồ sơ hình học riêng của tập.' }
    expect(validateExceptions([ok], found, () => true)).toEqual([])
    expect(validateExceptions([{ ...ok, rule: 'anything' }], found, () => true)).toHaveLength(1)
    expect(validateExceptions([{ ...ok, path: 'src/volumes/demo/vol-1/kit/kit.tsx' }], found, () => true)).toHaveLength(1)
    expect(validateExceptions([{ ...ok, adr: '14' }], found, () => true)).toHaveLength(1)
    expect(validateExceptions([ok], found, () => false)).toHaveLength(1)
    expect(validateExceptions([{ ...ok, reason: 'cần' }], found, () => true)).toHaveLength(1)
    expect(validateExceptions([ok, ok], found, () => true)).toHaveLength(1)

    expect(applyExceptions(found, [ok])['volume-files']).toEqual([])
    expect(applyExceptions(found, [{ ...ok, rule: 'volume-imports' }])['volume-files']).toHaveLength(1)
  })

  if (updateBaseline) {
    it('rewrites the baseline: counts may move between the files of a series, the total of a series never grows, and a rule the file does not list yet starts from what main holds under it', () => {
      const onMain = branchPoint.state === 'found' ? applyExceptions(branchPoint.scan.violations, branchPoint.exceptions) : null
      const { ceiling, unseeded } = baselineCeiling(config.baseline, onMain && (Object.fromEntries(SERIES_RULE_IDS.map((rule) => [rule, countByPath(onMain[rule])])) as SeriesConformanceConfig['baseline']))
      expect(unseeded, `a rule new to the baseline takes its first numbers from the tree of ${BASE_REF}, which could not be read`).toEqual([])
      const grew = compareTotals(totalsBySeries(actual), ceiling)
      expect(grew, 'a baseline never grows: fix the violation, or add an exception with an ADR (ADR-0014)').toEqual([])
      writeFileSync(configFile, `${JSON.stringify({ ...config, baseline: actual }, null, 2)}\n`)
    })
    return
  }

  it('has no violation beyond the baseline (fix it, move it into the series, or add an exception with an ADR)', () => {
    const { worse } = compareWithBaseline(actual, config.baseline)
    const detail = worse.flatMap((line) => {
      const [rule, path] = line.split(': ')
      return [line, ...afterExceptions[rule as keyof SeriesViolations].filter((message) => message.startsWith(`${path}: `)).map((message) => `    ${message}`)]
    })
    expect(detail).toEqual([])
  })

  it('keeps the baseline as small as the code: run with UPDATE_EBOOK_SERIES_BASELINE=1 after removing a violation', () => {
    expect(compareWithBaseline(actual, config.baseline).stale).toEqual([])
  })

  it.skipIf(branchPoint.state !== 'found')(`adds no violation to the ones main had when this branch left it, whatever the baseline and the exceptions of this branch say (${branchPoint.state})`, () => {
    if (branchPoint.state !== 'found') return
    expect(addedSince(scan.violations, branchPoint.scan.violations, branchPoint.exceptions)).toEqual([])
  })

  it.skipIf(branchPoint.state !== 'found')(`starts no series that main does not know: a new series is registered on main first, by a change of its own (${branchPoint.state})`, () => {
    if (branchPoint.state !== 'found') return
    expect(unregisteredSeries([...scan.series.keys()], [...branchPoint.scan.series.keys()], branchPoint.registered)).toEqual([])
  })

  it.skipIf(branchPoint.state !== 'found')(`lets no file of a series or a volume grow past 300 lines, or past the length main had if that was longer (${branchPoint.state})`, () => {
    if (branchPoint.state !== 'found') return
    expect(overgrownBookFiles(scan.sizes, branchPoint.scan.sizes)).toEqual([])
  })

  it('keeps Korean General, the series every volume of which is a palette, at zero', () => {
    const lines = SERIES_RULE_IDS.flatMap((rule) => afterExceptions[rule].filter((message) => /^src\/(?:series|volumes)\/korean-general\//.test(message)))
    expect(lines).toEqual([])
  })
})
