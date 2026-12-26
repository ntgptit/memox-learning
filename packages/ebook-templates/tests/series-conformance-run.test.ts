import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { type GuardRun, listFindings, runSeriesConformance, updateSeriesBaseline } from './series-conformance-run.ts'
import { SERIES_RULE_IDS, type SeriesConformanceConfig } from './series-conformance-types.ts'

const PKG = 'packages/ebook-templates'
const CONFIG_FILE = `${PKG}/series-conformance.json`
const emptyBaseline = () => Object.fromEntries(SERIES_RULE_IDS.map((rule) => [rule, {} as Record<string, number>])) as SeriesConformanceConfig['baseline']
const config = (change: Partial<SeriesConformanceConfig> = {}): string =>
  `${JSON.stringify({ classPrefix: { demo: 'demo-' }, exceptions: [], baseline: emptyBaseline(), ...change }, null, 2)}\n`

const VOLUME_INDEX = "import { demoSeriesKit } from '../../../series/demo/index.ts'\nimport './styles/palette.css'\nimport { manifest } from './manifest.ts'\n\nexport const volume = { ...manifest, kit: demoSeriesKit }\n"

/** A repository with one series, one volume, and nothing any rule objects to. */
const TREE: Record<string, string> = {
  'apps/web/src/index.css': '@custom-variant dark (&:is(.dark *):not(:is(.scheme-paper, .scheme-paper *, .scheme-sepia, .scheme-sepia *)));\n',
  [CONFIG_FILE]: config(),
  [`${PKG}/src/core/styles/primitives.css`]: '[data-ebook-root] { --eb-paper: #fff; }\n[data-ebook-root] .eb-page { background: var(--eb-paper); color: var(--eb-accent); }\n',
  [`${PKG}/src/core/strategies/contracts.ts`]: 'export interface EbookStrategies {\n  readonly pageLayout: unknown\n  readonly question: unknown\n}\n',
  [`${PKG}/src/series/demo/styles/series.css`]: '[data-ebook-root][data-book^="demo/"] .demo-banner { background: var(--demo-band); }\n',
  [`${PKG}/src/series/demo/kit.tsx`]: 'export const demoSeriesKit = {}\n',
  [`${PKG}/src/series/demo/index.ts`]: "import './styles/series.css'\n\nexport { demoSeriesKit } from './kit.tsx'\n",
  [`${PKG}/src/volumes/registry.ts`]: 'export const registry = []\n',
  [`${PKG}/src/volumes/demo/vol-1/index.ts`]: VOLUME_INDEX,
  [`${PKG}/src/volumes/demo/vol-1/manifest.ts`]: "export const manifest = { templateKey: 'demo/vol-1' }\n",
  [`${PKG}/src/volumes/demo/vol-1/styles/palette.css`]: '[data-ebook-root][data-book="demo/vol-1"] { --eb-accent: #d81b55; --demo-band: #eee; }\n',
}

const LOOSE_FILE = `${PKG}/src/volumes/demo/vol-1/extra.ts`
const LOOSE_KEY = 'src/volumes/demo/vol-1/extra.ts'
const GLOB_FILE = `${PKG}/src/core/blocks/all.ts`
const GLOB_KEY = 'src/core/blocks/all.ts'

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

function write(root: string, files: Record<string, string>): void {
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, rel)), { recursive: true })
    writeFileSync(join(root, rel), text)
  }
}

/** TREE plus `extra`, in a folder of its own that is no git repository. */
function tree(extra: Record<string, string> = {}): string {
  const root = mkdtempSync(join(tmpdir(), 'series-conformance-run-'))
  roots.push(root)
  write(root, { ...TREE, ...extra })
  return root
}

/** TREE plus `onMain` committed as origin/main, then `since` written on top without a commit. */
function treeOnMain(onMain: Record<string, string>, since: Record<string, string>): string {
  const root = tree(onMain)
  const git = (...args: string[]) =>
    execFileSync('git', ['-c', 'user.name=guard', '-c', 'user.email=guard@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: root, stdio: 'pipe' })
  git('init', '-q')
  git('add', '-A')
  git('commit', '-q', '-m', 'main')
  git('update-ref', 'refs/remotes/origin/main', 'HEAD')
  write(root, since)
  return root
}

const run = (root: string): GuardRun => runSeriesConformance(join(root, PKG))
const failed = (result: GuardRun): string[] => result.failures.map((failure) => failure.check)
const linesOf = (result: GuardRun, check: string): string => result.failures.filter((failure) => failure.check === check).flatMap((failure) => failure.lines).join('\n')

describe('the guard command on a tree built for the test (ADR-0016)', () => {
  it('passes a tree that keeps every rule, and names the comparisons it could not make without git', () => {
    const result = run(tree())
    expect(result.failures).toEqual([])
    expect(result.skipped.map((line) => line.split(':')[0])).toEqual(['main', 'new-series', 'file-length'])
    expect(result.summary).toMatch(new RegExp(`^${String(SERIES_RULE_IDS.length)} rules, 9 files`))
  })

  it('fails on a finding beyond the baseline, and prints the rule, the file and the finding itself', () => {
    const result = run(tree({ [LOOSE_FILE]: 'export const extra = 1\n' }))
    expect(failed(result)).toEqual(['baseline'])
    expect(linesOf(result, 'baseline')).toContain(`volume-files: ${LOOSE_KEY}: baseline 0, now 1`)
    expect(linesOf(result, 'baseline')).toMatch(new RegExp(`\\n {4}${LOOSE_KEY}: `))
  })

  it('lets a finding the baseline lists pass, and fails once the baseline lists more than the tree holds', () => {
    const listed = config({ baseline: { ...emptyBaseline(), 'volume-files': { [LOOSE_KEY]: 1 } } })
    expect(run(tree({ [LOOSE_FILE]: 'export const extra = 1\n', [CONFIG_FILE]: listed })).failures).toEqual([])
    const stale = run(tree({ [CONFIG_FILE]: listed }))
    expect(failed(stale)).toEqual(['stale-baseline'])
    expect(linesOf(stale, 'stale-baseline')).toContain(`volume-files: ${LOOSE_KEY}: baseline 1, now 0`)
  })

  it('fails on a rule that takes no baseline even when the baseline lists the finding', () => {
    const listed = config({ baseline: { ...emptyBaseline(), 'imports-followable': { [GLOB_KEY]: 1 } } })
    const result = run(tree({ [GLOB_FILE]: "export const all = import.meta.glob('./*.tsx')\n", [CONFIG_FILE]: listed }))
    expect(failed(result)).toEqual(['absolute'])
    expect(linesOf(result, 'absolute')).toContain(`imports-followable: ${GLOB_KEY}: uses import.meta.glob`)
  })

  it('refuses an exception for a rule that takes none', () => {
    const exception = { rule: 'imports-followable', path: GLOB_KEY, adr: '0016', reason: 'The blocks of this folder are listed by the bundler.' }
    const result = run(tree({ [GLOB_FILE]: "export const all = import.meta.glob('./*.tsx')\n", [CONFIG_FILE]: config({ exceptions: [exception] }), 'docs/architecture/decisions/0016-x.md': '# x\n' }))
    expect(failed(result)).toEqual(['exceptions', 'absolute'])
    expect(linesOf(result, 'exceptions')).toContain('takes no exception')
  })

  it('reports a tree in which it finds no series, and one whose light schemes it cannot read', () => {
    const empty = mkdtempSync(join(tmpdir(), 'series-conformance-run-'))
    roots.push(empty)
    write(empty, { [CONFIG_FILE]: config({ classPrefix: {} }), 'apps/web/src/index.css': '@custom-variant dark (&:is(.dark *));\n' })
    const result = run(empty)
    expect(failed(result)).toEqual(['tree', 'config'])
    expect(linesOf(result, 'config')).toContain('apps/web/src/index.css')
  })
})

describe('comparing with main (ADR-0016)', () => {
  it('fails on a finding main did not have, whatever the baseline of the branch says', () => {
    const listed = config({ baseline: { ...emptyBaseline(), 'volume-files': { [LOOSE_KEY]: 1 } } })
    const result = run(treeOnMain({}, { [LOOSE_FILE]: 'export const extra = 1\n', [CONFIG_FILE]: listed }))
    expect(result.skipped).toEqual([])
    expect(failed(result)).toEqual(['main'])
    expect(linesOf(result, 'main')).toContain('volume-files: demo: was 0, now 1')
  })

  it('passes a finding main already had and the baseline lists', () => {
    const listed = config({ baseline: { ...emptyBaseline(), 'volume-files': { [LOOSE_KEY]: 1 } } })
    const result = run(treeOnMain({ [LOOSE_FILE]: 'export const extra = 1\n', [CONFIG_FILE]: listed }, {}))
    expect(result.failures).toEqual([])
    expect(result.skipped).toEqual([])
  })

  it('fails on a series main does not know, and on a file that grows past 300 lines', () => {
    const fresh = {
      [CONFIG_FILE]: config({ classPrefix: { demo: 'demo-', fresh: 'fr-' } }),
      [`${PKG}/src/series/fresh/styles/series.css`]: '[data-ebook-root][data-book^="fresh/"] .fr-card { border-color: var(--fr-edge); }\n',
      [`${PKG}/src/series/fresh/kit.tsx`]: 'export const freshSeriesKit = {}\n',
      [`${PKG}/src/series/fresh/index.ts`]: "import './styles/series.css'\n\nexport { freshSeriesKit } from './kit.tsx'\n",
      [`${PKG}/src/volumes/fresh/first/index.ts`]: VOLUME_INDEX.replaceAll('demo', 'fresh'),
      [`${PKG}/src/volumes/fresh/first/manifest.ts`]: "export const manifest = { templateKey: 'fresh/first' }\n",
      [`${PKG}/src/volumes/fresh/first/styles/palette.css`]: '[data-ebook-root][data-book="fresh/first"] { --eb-accent: #123; --fr-edge: #000; }\n',
      [`${PKG}/src/series/demo/kit.tsx`]: `export const demoSeriesKit = {}\n${'export {}\n'.repeat(300)}`,
    }
    const result = run(treeOnMain({}, fresh))
    expect(failed(result)).toEqual(['new-series', 'file-length'])
    expect(linesOf(result, 'new-series')).toContain('fresh')
    expect(linesOf(result, 'file-length')).toContain('src/series/demo/kit.tsx: 301 lines, the limit is 300')
  })
})

describe('rewriting the baseline (ADR-0016)', () => {
  const read = (root: string) => JSON.parse(readFileSync(join(root, CONFIG_FILE), 'utf8')) as SeriesConformanceConfig

  it('writes a smaller baseline once a finding is gone, after which the guard passes', () => {
    const root = tree({ [CONFIG_FILE]: config({ baseline: { ...emptyBaseline(), 'volume-files': { [LOOSE_KEY]: 1 } } }) })
    const result = updateSeriesBaseline(join(root, PKG))
    expect(result.failures).toEqual([])
    expect(result.written).toBe(true)
    expect(read(root).baseline['volume-files']).toEqual({})
    expect(run(root).failures).toEqual([])
  })

  it('never writes a baseline that grew', () => {
    const root = tree({ [LOOSE_FILE]: 'export const extra = 1\n' })
    const before = readFileSync(join(root, CONFIG_FILE), 'utf8')
    const result = updateSeriesBaseline(join(root, PKG))
    expect(failed(result)).toEqual(['update'])
    expect(linesOf(result, 'update')).toContain('volume-files: demo: was 0, now 1')
    expect(result.written).toBe(false)
    expect(readFileSync(join(root, CONFIG_FILE), 'utf8')).toBe(before)
  })

  it('refuses to give a rule the file does not list its first numbers when the tree of main cannot be read', () => {
    const { 'css-specificity-tie': _, ...withoutOneRule } = emptyBaseline()
    const root = tree({ [CONFIG_FILE]: config({ baseline: withoutOneRule as SeriesConformanceConfig['baseline'] }) })
    const result = updateSeriesBaseline(join(root, PKG))
    expect(failed(result)).toEqual(['update'])
    expect(linesOf(result, 'update')).toContain('css-specificity-tie')
    expect(result.written).toBe(false)
  })

  it('gives a rule the file does not list the numbers main holds under it, and no more', () => {
    const { 'volume-files': _, ...withoutOneRule } = emptyBaseline()
    const unlisted = config({ baseline: withoutOneRule as SeriesConformanceConfig['baseline'] })
    const seeded = treeOnMain({ [LOOSE_FILE]: 'export const extra = 1\n', [CONFIG_FILE]: unlisted }, {})
    expect(updateSeriesBaseline(join(seeded, PKG)).written).toBe(true)
    expect(read(seeded).baseline['volume-files']).toEqual({ [LOOSE_KEY]: 1 })

    const grown = treeOnMain({ [CONFIG_FILE]: unlisted }, { [LOOSE_FILE]: 'export const extra = 1\n' })
    expect(failed(updateSeriesBaseline(join(grown, PKG)))).toEqual(['update'])
  })
})

describe('listing the findings (guard --list)', () => {
  const LOOSE = { [LOOSE_FILE]: 'export const extra = 1\n', [`${PKG}/src/series/demo/loose.ts`]: 'export const loose = 1\n' }

  it('prints every finding as its rule, a tab and the finding, in the order of the rules and then of the findings', () => {
    const lines = listFindings(join(tree(LOOSE), PKG))
    expect(lines).toEqual([...lines].sort((a, b) => SERIES_RULE_IDS.indexOf(a.split('\t')[0] as never) - SERIES_RULE_IDS.indexOf(b.split('\t')[0] as never) || a.localeCompare(b)))
    expect(lines.filter((line) => line.startsWith('volume-files\t'))).toEqual([expect.stringContaining(`volume-files\t${LOOSE_KEY}: `)])
    expect(lines.some((line) => line.startsWith('series-layout\tsrc/series/demo/loose.ts: '))).toBe(true)
  })

  it('lists nothing on a tree that keeps every rule', () => {
    expect(listFindings(join(tree(), PKG))).toEqual([])
  })

  it('keeps the findings of one rule, or of one series (its series folder and its volumes), or of Core', () => {
    const pkgRoot = join(tree({ ...LOOSE, [GLOB_FILE]: "export const all = import.meta.glob('./*.tsx')\n" }), PKG)
    const all = listFindings(pkgRoot)
    expect(listFindings(pkgRoot, { rule: 'volume-files' })).toEqual(all.filter((line) => line.startsWith('volume-files\t')))
    const demo = listFindings(pkgRoot, { series: 'demo' })
    expect(demo.length).toBeGreaterThan(1)
    expect(demo.every((line) => /\tsrc\/(?:series|volumes)\/demo[/:]/.test(line))).toBe(true)
    const core = listFindings(pkgRoot, { series: 'core' })
    expect(core.length).toBeGreaterThan(0)
    expect(core.every((line) => line.includes(`\t${GLOB_KEY}`))).toBe(true)
    expect([...demo, ...core].sort()).toEqual([...all].sort())
  })

  it('refuses a rule that does not exist', () => {
    expect(() => listFindings(join(tree(), PKG), { rule: 'no-such-rule' })).toThrow(/unknown rule "no-such-rule"/)
  })
})

describe('where the guard runs', () => {
  it('is the last thing lint of the package does, so `pnpm lint`, `pnpm check` and the gate all run it', () => {
    const scripts = (JSON.parse(readFileSync(resolve(import.meta.dirname, '../package.json'), 'utf8')) as { scripts: Record<string, string> }).scripts
    expect(scripts.guard).toBe('node --experimental-strip-types --no-warnings tests/series-conformance-cli.ts')
    expect(scripts.lint?.split('&&').map((part) => part.trim())).toEqual(['oxlint --deny-warnings', 'pnpm run --silent guard'])
    const gate = readFileSync(resolve(import.meta.dirname, '../../../scripts/gate.mjs'), 'utf8')
    expect(gate).toMatch(/step\('ebook-templates-lint', [^\n]*\['--filter', EBOOK_TEMPLATES, 'run', 'lint'\]/)
  })
})
