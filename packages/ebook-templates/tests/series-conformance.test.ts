import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import {
  SERIES_RULE_IDS,
  applyExceptions,
  checkNamingPrefix,
  checkPrefixRegistry,
  checkSeriesTargetsOneVolume,
  checkVolumeCssTokensOnly,
  checkVolumeFile,
  checkVolumeImports,
  checkVolumeTokenTable,
  collectSeriesConformance,
  addedSince,
  checkCoreClassNames,
  compareTotals,
  compareWithBaseline,
  countByPath,
  overgrownBookFiles,
  totalsBySeries,
  unregisteredSeries,
  validateExceptions,
  type SeriesConformanceConfig,
  type SeriesConformanceScan,
  type SeriesViolations,
} from './series-conformance-checks.ts'

const pkgRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const repoRoot = resolve(pkgRoot, '../..')
const configFile = join(pkgRoot, 'series-conformance.json')
const adrDir = join(repoRoot, 'docs/architecture/decisions')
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

function adrExists(adr: string): boolean {
  return existsSync(adrDir) && readdirSync(adrDir).some((name) => name.startsWith(`${adr}-`) && name.endsWith('.md'))
}

function emptyViolations(): SeriesViolations {
  return Object.fromEntries(SERIES_RULE_IDS.map((rule) => [rule, [] as string[]])) as SeriesViolations
}

/** ADR-0014: in a series with two volumes or more, a volume is a table of tokens and every drawing lives in the series. */
describe('series conformance (ADR-0014)', () => {
  it('finds the series of this package', () => {
    expect([...scan.series.keys()].sort()).toEqual(expect.arrayContaining(['korean-general', 'korean-grammar-in-use', 'topik']))
    expect(scan.multiVolumeSeries).toEqual(expect.arrayContaining(['korean-general', 'korean-grammar-in-use']))
    expect(scan.layout).toEqual([])
  })

  it('volume-files: a volume holds index.ts, manifest.ts and styles/palette.css, nothing else', () => {
    expect(checkVolumeFile('src/volumes/demo/vol-1/index.ts')).toEqual([])
    expect(checkVolumeFile('src/volumes/demo/vol-1/manifest.ts')).toEqual([])
    expect(checkVolumeFile('src/volumes/demo/vol-1/styles/palette.css')).toEqual([])
    expect(checkVolumeFile('src/volumes/demo/vol-1/kit/kit.tsx')).toHaveLength(1)
    expect(checkVolumeFile('src/volumes/demo/vol-1/styles/boxes.css')).toHaveLength(1)
    expect(checkVolumeFile('src/volumes/demo/vol-1/model/tokens.ts')).toHaveLength(1)
    expect(checkVolumeFile('src/volumes/demo/vol-1/sheet/profile.ts')).toHaveLength(1)
    expect(checkVolumeFile('src/volumes/demo/shared-kit.tsx')).toHaveLength(1)
    expect(checkVolumeFile('src/volumes/registry.ts')).toEqual([])
  })

  it('volume-css-tokens-only: a volume stylesheet assigns tokens and draws nothing', () => {
    const rel = 'src/volumes/demo/vol-1/styles/palette.css'
    expect(checkVolumeCssTokensOnly(rel, '[data-book="demo/vol-1"] { --eb-accent: #d81b55; --demo-band: url("data:image/svg+xml;utf8,<svg/>"); }')).toEqual([])
    expect(checkVolumeCssTokensOnly(rel, '@media (min-width: 640px) { [data-book="demo/vol-1"] { --eb-accent: #000; } }')).toEqual([])
    expect(checkVolumeCssTokensOnly(rel, '[data-book="demo/vol-1"] .demo-tips { display: grid; --eb-accent: #000; padding: 4px }')).toHaveLength(2)
    expect(checkVolumeCssTokensOnly(rel, '@media (min-width: 640px) { [data-book="demo/vol-1"] .demo-tips { gap: 8px; } }')).toHaveLength(1)
    expect(checkVolumeCssTokensOnly(rel, '@font-face { font-family: "Demo"; src: url(demo.woff2); }')).toHaveLength(1)
    expect(checkVolumeCssTokensOnly(rel, '@keyframes demo-spin { from { opacity: 0 } to { opacity: 1 } }')).toHaveLength(1)
    expect(checkVolumeCssTokensOnly(rel, '@import "./boxes.css";')).toHaveLength(1)
  })

  it('volume-imports: a volume imports Core, its own series and its own files, and builds no kit', () => {
    const rel = 'src/volumes/demo/vol-1/index.ts'
    const clean = `
      import '../../../series/demo/series.css'
      import './styles/palette.css'
      import type { EbookVolumeDefinition } from '../../../core/kit/contract.ts'
      import { demoSeriesKit } from '../../../series/demo/kit.tsx'
      import { demoManifest } from './manifest.ts'
      export const demoVolume: EbookVolumeDefinition = { ...demoManifest, kit: demoSeriesKit }
    `
    expect(checkVolumeImports(rel, clean)).toEqual([])
    expect(checkVolumeImports(rel, "import '@fontsource/hi-melody/400.css'")).toHaveLength(1)
    expect(checkVolumeImports(rel, "import type { ReactNode } from 'react'")).toHaveLength(1)
    expect(checkVolumeImports(rel, "import { otherKit } from '../../../series/other/kit.tsx'")).toHaveLength(1)
    expect(checkVolumeImports(rel, "import { x } from '../vol-2/manifest.ts'")).toHaveLength(1)
    expect(checkVolumeImports(rel, 'export const kit = defineEbookKit({ coreKit, strategies })')).toHaveLength(1)
    expect(checkVolumeImports(rel, 'export const kit = extendEbookKit(demoSeriesKit, { coreKit: { PageFrame } })')).toHaveLength(1)
    expect(checkVolumeImports(rel, "export const Tips = (props: { label: string }) => h('div', null, props.label)")).toHaveLength(1)
    expect(checkVolumeImports(rel, 'export function tips() { return 1 }')).toHaveLength(1)
    expect(checkVolumeImports(rel, 'export class Tips {}')).toHaveLength(1)
    expect(checkVolumeImports(rel, "// the class of this volume, a function of its series\nexport const demoVolume = { title: 'Master class' }")).toEqual([])
    expect(checkVolumeImports(rel, "export const demoVolume = { kit: createDemoKit({ opener: 'ring' }) }")).toEqual([])

    expect(checkVolumeImports(rel, "import { PageFrame } from '../../../core/blocks/page-frame.tsx'")).toHaveLength(1)
    expect(checkVolumeImports(rel, "import { type EbookVolumeDefinition, PageFrame } from '../../../core/index.ts'")).toHaveLength(1)
    expect(checkVolumeImports(rel, "export { PageFrame } from '../../../core/blocks/page-frame.tsx'")).toHaveLength(1)
    expect(checkVolumeImports(rel, "import { CORE_BLOCK_KINDS, registerCustomBlockAlias } from '../../../core/schema/index.ts'")).toEqual([])
    expect(checkVolumeImports(rel, "import type { EbookVolumeManifest } from '../../../core/kit/contract.ts'")).toEqual([])
  })

  it('Core: a class is eb-, and no selector targets a book; tokens of the host may be restated', () => {
    const rel = 'src/core/styles/primitives.css'
    expect(checkCoreClassNames(rel, '[data-ebook-root] { --text-base: 1rem; --eb-paper: #fff; }\n[data-ebook-root].dark .eb-page.scheme-sepia { color: red; }')).toEqual([])
    expect(checkCoreClassNames(rel, '[data-ebook-root] .b7-tips { display: grid; }')).toEqual([`${rel}: class .b7-tips lacks the prefix "eb-"`])
  })

  it('volume-token-table: a volume sets only tokens that Core or its series declares or reads, and every token they need', () => {
    const shared = [
      '[data-book^="demo/"] .demo-banner { background: var(--eb-banner); color: var(--demo-ink, #111); border-color: var(--demo-edge); }',
      '[data-ebook-root] { --eb-paper: #fff; } [data-ebook-root] .eb-page { background: var(--eb-paper); }',
      'export function Band() { return <div className="bg-[var(--demo-band)]" style={{ "--demo-local": "1px" }} /> }',
    ]
    const check = (volumeCss: string) =>
      checkVolumeTokenTable({ pathKey: 'src/volumes/demo/vol-1/styles/palette.css', volumeCss, sharedSources: shared, tokenPrefixes: ['eb-', 'demo-'] })

    expect(check('[data-book="demo/vol-1"] { --eb-banner: #f35181; --demo-edge: #000; --demo-band: #eee; --demo-ink: #222; }')).toEqual([])
    expect(check('[data-book="demo/vol-1"] { --eb-banner: #f35181; --demo-edge: #000; --demo-band: #eee; --b4-note-paper: #fcfcc9; }')).toEqual([
      'src/volumes/demo/vol-1/styles/palette.css: sets --b4-note-paper, which neither Core nor the series declares or reads',
    ])
    expect(check('[data-book="demo/vol-1"] { --eb-banner: #f35181; --demo-band: #eee; }')).toEqual([
      'src/volumes/demo/vol-1/styles/palette.css: lacks --demo-edge, which Core or the series reads without a fallback',
    ])
    expect(check('[data-book="demo/vol-1"] { --demo-a: #111; --eb-banner: var(--demo-a); --demo-edge: #000; --demo-band: #eee; }')).toEqual([])
  })

  it('naming-prefix: classes and tokens of a series carry its prefix or the prefix of Core', () => {
    const rel = 'src/series/demo/series.css'
    const clean = '.dark [data-book^="demo/"]:not(:where(.scheme-paper *)) .demo-banner.eb-page .sr-only { --demo-band: #000; --eb-accent: #111; color: red; }'
    expect(checkNamingPrefix(rel, clean, 'demo-')).toEqual([])
    expect(checkNamingPrefix(rel, '[data-book^="demo/"] .b4-tips { --b4-gap: 4px; }', 'demo-')).toEqual([
      'src/series/demo/series.css: class .b4-tips lacks the prefix "demo-" (or "eb-" for a Core hook)',
      'src/series/demo/series.css: token --b4-gap lacks the prefix "demo-" (or "eb-" for a Core token)',
    ])
    expect(checkNamingPrefix(rel, '[data-book^="demo/"] .banner, [data-book^="demo/"] .banner:hover { color: red; }', 'demo-')).toHaveLength(1)
    expect(checkNamingPrefix(rel, '[data-book^="demo/"] img[src$=".png"] { opacity: 0.5; }', 'demo-')).toEqual([])
  })

  it('series-targets-one-volume: a series draws for all its volumes, never for one', () => {
    const css = 'src/series/demo/series.css'
    expect(checkSeriesTargetsOneVolume(css, '[data-book^="demo/"] .demo-banner { color: red; }', 'demo')).toEqual([])
    expect(checkSeriesTargetsOneVolume(css, '[data-ebook-root][data-book="demo/vol-4"] .demo-tips { display: grid; }', 'demo')).toHaveLength(1)
    expect(checkSeriesTargetsOneVolume(css, '[data-book$="/vol-4"] .demo-tips, [data-book^="demo/"] .demo-x { display: grid; }', 'demo')).toHaveLength(1)

    const code = 'src/series/demo/kit.tsx'
    expect(checkSeriesTargetsOneVolume(code, "const headphone = key === 'demo/vol-2'", 'demo')).toHaveLength(1)
    expect(checkSeriesTargetsOneVolume(code, "export const RULE_BOX_TYPE_ID = 'demo/vol-1:rule-box'", 'demo')).toEqual([])
    expect(checkSeriesTargetsOneVolume(code, "import { x } from '../../series/demo/kit.tsx'\nconst sel = '[data-book^=\"demo/\"]'", 'demo')).toEqual([])

    const volumes = ['vol-1', 'vol-4']
    expect(checkSeriesTargetsOneVolume(code, "if (key.endsWith('vol-4')) return <Tips />", 'demo', volumes)).toHaveLength(1)
    expect(checkSeriesTargetsOneVolume(code, 'const byVolume = { "vol-1": Plain, "vol-4": Tips }', 'demo', volumes)).toHaveLength(2)
    expect(checkSeriesTargetsOneVolume(code, "const tone = 'vol-40'\nconst file = './vol-4.css'", 'demo', volumes)).toEqual([])
    expect(checkSeriesTargetsOneVolume(css, '[data-book^="demo/"] [data-demo-volume="vol-4"] .demo-tips { display: grid; }', 'demo', volumes)).toHaveLength(1)
    expect(checkSeriesTargetsOneVolume(css, '[data-book^="demo/"] [data-appearance="vol-4-wide"] .demo-tips { display: grid; }', 'demo', volumes)).toEqual([])

    expect(checkSeriesTargetsOneVolume(code, 'const { templateKey } = useEbookRenderContext()', 'demo', volumes)).toHaveLength(1)
    expect(checkSeriesTargetsOneVolume(code, "const last = Number(context.templateKey?.at(-1))\nconst tail = templateKey?.endsWith('-4')", 'demo', volumes)).toHaveLength(2)
    expect(checkSeriesTargetsOneVolume(code, "const own = element.closest('[data-book$=\"-4\"]')", 'demo', volumes)).toHaveLength(1)
    expect(checkSeriesTargetsOneVolume(code, 'const key = root.dataset.book', 'demo', volumes)).toHaveLength(1)
    expect(checkSeriesTargetsOneVolume(code, '<li data-bookmark-id={id} data-book-title={title} />', 'demo', volumes)).toEqual([])
  })

  it('would have stopped the per-volume kit of PR #74, and the same kit moved into the series', () => {
    const volumeCss = '[data-ebook-root][data-book="korean-general/book-4"] .b4-tips { display: grid; padding: 12px; --b4-tips-edge: #e2dc8a; }'
    expect(checkVolumeFile('src/volumes/korean-general/book-4/kit/boxes.tsx')).toHaveLength(1)
    expect(checkVolumeFile('src/volumes/korean-general/book-4/styles/boxes.css')).toHaveLength(1)
    expect(checkVolumeCssTokensOnly('src/volumes/korean-general/book-4/styles/boxes.css', volumeCss)).toHaveLength(2)
    expect(checkNamingPrefix('src/volumes/korean-general/book-4/styles/boxes.css', volumeCss, 'kg-')).toHaveLength(2)
    expect(
      checkVolumeImports(
        'src/volumes/korean-general/book-4/index.ts',
        "import '@fontsource/hi-melody/400.css'\nimport { koreanGeneralBook4Kit } from './kit/kit.tsx'\nexport const kit = defineEbookKit({})",
      ),
    ).toHaveLength(2)
    expect(
      checkSeriesTargetsOneVolume('src/series/korean-general/book4/boxes.css', '[data-ebook-root][data-book="korean-general/book-4"] .kg-tips { display: grid; }', 'korean-general'),
    ).toHaveLength(1)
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

  it('compares counts with the baseline: more is a violation, fewer asks for a smaller baseline', () => {
    const baseline = { ...actualOf({}), 'volume-files': { 'a.tsx': 1, 'b.tsx': 2 } }
    expect(compareWithBaseline({ ...actualOf({}), 'volume-files': { 'a.tsx': 1, 'b.tsx': 2 } }, baseline)).toEqual({ worse: [], stale: [] })
    expect(compareWithBaseline({ ...actualOf({}), 'volume-files': { 'a.tsx': 1, 'b.tsx': 3 } }, baseline).worse).toEqual(['volume-files: b.tsx: baseline 2, now 3'])
    expect(compareWithBaseline({ ...actualOf({}), 'volume-files': { 'a.tsx': 1, 'b.tsx': 2, 'c.tsx': 1 } }, baseline).worse).toEqual(['volume-files: c.tsx: baseline 0, now 1'])
    expect(compareWithBaseline({ ...actualOf({}), 'volume-files': { 'b.tsx': 2 } }, baseline).stale).toEqual(['volume-files: a.tsx: baseline 1, now 0'])
  })

  it('adds a baseline up by rule and by series, and reports a total that grew', () => {
    const before = actualOf({ 'volume-files': { 'src/volumes/demo/vol-1/kit/a.tsx': 1, 'src/volumes/demo/vol-2/kit/b.tsx': 2, 'src/series/other/x.css': 4, 'src/core/styles/a.css': 1 } })
    expect(totalsBySeries(before)['volume-files']).toEqual({ core: 1, demo: 3, other: 4 })

    const moved = actualOf({ 'volume-files': { 'src/volumes/demo/vol-1/kit/a.tsx': 3, 'src/series/other/x.css': 2, 'src/series/other/y.css': 2, 'src/core/styles/a.css': 1 } })
    expect(compareTotals(totalsBySeries(moved), totalsBySeries(before))).toEqual([])

    const grown = actualOf({ 'volume-files': { 'src/volumes/demo/vol-1/kit/a.tsx': 4, 'src/series/other/x.css': 4, 'src/core/styles/a.css': 1 }, 'naming-prefix': { 'src/series/new/x.css': 1 } })
    expect(compareTotals(totalsBySeries(grown), totalsBySeries(before))).toEqual(['naming-prefix: new: was 0, now 1', 'volume-files: demo: was 3, now 4'])
  })

  if (updateBaseline) {
    it('rewrites the baseline: counts may move between the files of a series, the total of a series never grows', () => {
      const grew = compareTotals(totalsBySeries(actual), totalsBySeries(config.baseline))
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

const FIXTURE_PREFIXES = { demo: 'demo-', solo: 'solo-' }

function demoVolume(volume: string): Record<string, string> {
  const dir = `src/volumes/demo/${volume}`
  return {
    [`${dir}/index.ts`]: `import '../../../series/demo/series.css'\nimport './styles/palette.css'\nimport { demoSeriesKit } from '../../../series/demo/kit.tsx'\nimport { manifest } from './manifest.ts'\n\nexport const volume = { ...manifest, kit: demoSeriesKit }\n`,
    [`${dir}/manifest.ts`]: `export const manifest = { templateKey: 'demo/${volume}' }\n`,
    [`${dir}/styles/palette.css`]: `[data-ebook-root][data-book="demo/${volume}"] { --eb-accent: #d81b55; --demo-band: #eee; }\n`,
  }
}

/** Core, the series `demo` with two palette volumes, and the one-volume series `solo` whose kit lives in its volume. */
const BASE_TREE: Record<string, string> = {
  'src/css.d.ts': "declare module '*.css'\n",
  'src/core/styles/primitives.css': '[data-ebook-root] { --eb-paper: #fff; }\n[data-ebook-root] .eb-page { background: var(--eb-paper); color: var(--eb-accent); }\n',
  'src/core/kit/context.tsx': 'export function useEbookRenderContext() { return { templateKey: undefined as string | undefined } }\n',
  'src/series/demo/series.css': '[data-ebook-root][data-book^="demo/"] .demo-banner { background: var(--demo-band); }\n',
  'src/series/demo/kit.tsx': 'export const demoSeriesKit = {}\n',
  'src/volumes/registry.ts': 'export const registry = []\n',
  ...demoVolume('vol-1'),
  ...demoVolume('vol-2'),
  'src/volumes/solo/only/index.ts': "import './styles/palette.css'\nimport { soloKit } from './kit/kit.tsx'\n\nexport const volume = { kit: soloKit }\n",
  'src/volumes/solo/only/manifest.ts': "export const manifest = { templateKey: 'solo/only' }\n",
  'src/volumes/solo/only/styles/palette.css': '[data-ebook-root][data-book="solo/only"] .solo-frame { display: grid; --solo-edge: #000; }\n',
  'src/volumes/solo/only/kit/kit.tsx': 'export const soloKit = defineEbookKit({})\nexport function SoloFrame() { return <div className="solo-frame" /> }\n',
}

/** Runs the guard on BASE_TREE plus `extra` (null removes a file). */
function scanTree(extra: Record<string, string | null> = {}, prefixes: Record<string, string> = FIXTURE_PREFIXES): SeriesConformanceScan {
  const root = mkdtempSync(join(tmpdir(), 'series-conformance-'))
  try {
    for (const [rel, text] of Object.entries({ ...BASE_TREE, ...extra })) {
      if (text === null) continue
      mkdirSync(dirname(join(root, rel)), { recursive: true })
      writeFileSync(join(root, rel), text)
    }
    return collectSeriesConformance(root, prefixes)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

function everyFinding(result: SeriesConformanceScan): string[] {
  return [...SERIES_RULE_IDS.flatMap((rule) => result.violations[rule].map((message) => `${rule}: ${message}`)), ...result.layout, ...result.problems]
}

const TIPS_TSX = "import type { ReactNode } from 'react'\n\nexport function Vol3Tips({ children }: { children: ReactNode }) {\n  return <div className=\"v3-tips\">{children}</div>\n}\n"
const SERIES_READS_KEY = (test: string) =>
  `import { useEbookRenderContext } from '../../core/kit/context.tsx'\n\nexport function DemoTips() {\n  const { templateKey } = useEbookRenderContext()\n  return ${test} ? <div className="demo-tips" /> : null\n}\n`

/** ADR-0014: every way of adding a book that keeps the gate green must be a way the series can reuse. */
describe('adding a book (ADR-0014), on a tree built for the test', () => {
  it('accepts the tree it starts from', () => {
    expect(everyFinding(scanTree())).toEqual([])
  })

  it('accepts a new volume of an existing series as three files', () => {
    expect(everyFinding(scanTree(demoVolume('vol-3')))).toEqual([])
  })

  it('accepts a look only one volume uses when it lives in the series and the volume asks for it by name', () => {
    const result = scanTree({
      'src/series/demo/kit.tsx': "export const demoSeriesKit = {}\nexport function createDemoKit(options: { opener: 'plain' | 'ring' }) { return { ...demoSeriesKit, options } }\n",
      'src/series/demo/series.css':
        '[data-ebook-root][data-book^="demo/"] .demo-banner { background: var(--demo-band); }\n[data-ebook-root][data-book^="demo/"] [data-demo-opener="ring"] .demo-opener { border-radius: 50%; border-color: var(--demo-ring, currentColor); }\n',
      ...demoVolume('vol-3'),
      'src/volumes/demo/vol-3/index.ts':
        "import '../../../series/demo/series.css'\nimport './styles/palette.css'\nimport { createDemoKit } from '../../../series/demo/kit.tsx'\nimport { manifest } from './manifest.ts'\n\nexport const volume = { ...manifest, kit: createDemoKit({ opener: 'ring' }) }\n",
      'src/volumes/demo/vol-3/styles/palette.css': '[data-ebook-root][data-book="demo/vol-3"] { --eb-accent: #0a5; --demo-band: #eee; --demo-ring: #0a5; }\n',
    })
    expect(everyFinding(result)).toEqual([])
  })

  it('accepts a new one-volume series with its kit in the volume, once its prefix is declared', () => {
    const fresh = {
      'src/volumes/fresh/first/index.ts': "import './styles/palette.css'\nexport { freshKit } from './kit/kit.tsx'\n",
      'src/volumes/fresh/first/manifest.ts': "export const manifest = { templateKey: 'fresh/first' }\n",
      'src/volumes/fresh/first/styles/palette.css': '[data-ebook-root][data-book="fresh/first"] .fr-card { display: grid; }\n',
      'src/volumes/fresh/first/kit/kit.tsx': 'export const freshKit = defineEbookKit({})\n',
    }
    expect(everyFinding(scanTree(fresh, { ...FIXTURE_PREFIXES, fresh: 'fr-' }))).toEqual([])
    expect(scanTree(fresh).problems).toEqual(['series-conformance.json: series "fresh" has no classPrefix'])
  })

  it.each<[string, Record<string, string>, string]>([
    ['a kit folder inside the new volume', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/kit/tips.tsx': TIPS_TSX }, 'volume-files'],
    ['a second stylesheet inside the new volume', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/styles/boxes.css': '[data-book="demo/vol-3"] { --demo-band: #000; }\n' }, 'volume-files'],
    ['a file next to the volume folders of the series', { 'src/volumes/demo/shared-kit.tsx': TIPS_TSX }, 'volume-files'],
    ['drawing CSS in the palette of the new volume', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/styles/palette.css': '[data-ebook-root][data-book="demo/vol-3"] { --eb-accent: #000; --demo-band: #eee; }\n[data-book="demo/vol-3"] .demo-tips { display: grid; }\n' }, 'volume-css-tokens-only'],
    ['a font imported by the new volume', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/index.ts': "import '@fontsource/hi-melody/400.css'\nimport './styles/palette.css'\n" }, 'volume-imports'],
    ['a kit the new volume builds itself', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/index.ts': "import { demoSeriesKit } from '../../../series/demo/kit.tsx'\n\nexport const kit = extendEbookKit(demoSeriesKit, {})\n" }, 'volume-imports'],
    ['a component the new volume defines through a helper the series re-exports', { 'src/series/demo/h.ts': "export { createElement as h } from 'react'\n", ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/index.ts': "import { h } from '../../../series/demo/h.ts'\n\nexport const Tips = (props: { label: string }) => h('div', { className: 'demo-tips' }, props.label)\n" }, 'volume-imports'],
    ['a Core component the new volume wires into its kit itself', { 'src/core/blocks/tips.tsx': 'export function Tips() { return null }\n', ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/index.ts': "import { Tips } from '../../../core/blocks/tips.tsx'\nimport { demoSeriesKit } from '../../../series/demo/kit.tsx'\n\nexport const volume = { kit: { ...demoSeriesKit, Tips } }\n" }, 'volume-imports'],
    ['the kit of another series', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/index.ts': "export { soloKit } from '../../solo/only/kit/kit.tsx'\n" }, 'volume-imports'],
    ['a token of the new volume that nothing reads', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/styles/palette.css': '[data-ebook-root][data-book="demo/vol-3"] { --eb-accent: #000; --demo-band: #eee; --v3-note-paper: #fcfcc9; }\n' }, 'volume-token-table'],
    ['a new volume without a token the series needs', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/styles/palette.css': '[data-ebook-root][data-book="demo/vol-3"] { --eb-accent: #000; }\n' }, 'volume-token-table'],
    ['a class of the series without its prefix', { 'src/series/demo/tips.css': '[data-ebook-root][data-book^="demo/"] .v3-tips { display: grid; }\n' }, 'naming-prefix'],
    ['a class of Core named after a book', { 'src/core/styles/tips.css': '[data-ebook-root] .v3-tips { display: grid; }\n' }, 'naming-prefix'],
    ['series CSS bound to the new volume', { ...demoVolume('vol-3'), 'src/series/demo/tips.css': '[data-ebook-root][data-book="demo/vol-3"] .demo-tips { display: grid; }\n' }, 'series-targets-one-volume'],
    ['Core CSS bound to the new volume', { ...demoVolume('vol-3'), 'src/core/styles/tips.css': '[data-ebook-root][data-book="demo/vol-3"] .eb-page { padding: 3px; }\n' }, 'series-targets-one-volume'],
    ['series code that compares templateKey with the key of the volume', { ...demoVolume('vol-3'), 'src/series/demo/tips.tsx': SERIES_READS_KEY("templateKey === 'demo/vol-3'") }, 'series-targets-one-volume'],
    ['series code that reads the tail of templateKey', { ...demoVolume('vol-3'), 'src/series/demo/tips.tsx': SERIES_READS_KEY("templateKey?.endsWith('/vol-3')") }, 'series-targets-one-volume'],
    ['series code that derives the volume from a digit of templateKey', { ...demoVolume('vol-3'), 'src/series/demo/tips.tsx': SERIES_READS_KEY('Number(templateKey?.at(-1)) === 3') }, 'series-targets-one-volume'],
    ['series code that writes templateKey into the page for its CSS to select', { ...demoVolume('vol-3'), 'src/series/demo/tips.tsx': SERIES_READS_KEY('templateKey').replace('<div className="demo-tips" />', '<div className="demo-tips" data-demo-vol={templateKey} />'), 'src/series/demo/tips.css': '[data-book^="demo/"] [data-demo-vol$="-3"].demo-tips { display: grid; }\n' }, 'series-targets-one-volume'],
    ['series code that looks the book up in the page', { ...demoVolume('vol-3'), 'src/series/demo/tips.tsx': "export function isVol3(element: HTMLElement) {\n  return element.closest('[data-book$=\"-3\"]') !== null\n}\n" }, 'series-targets-one-volume'],
  ])('rejects %s', (_name, extra, rule) => {
    expect(scanTree(extra).violations[rule as keyof SeriesViolations]).not.toEqual([])
  })

  it.each<[string, Record<string, string>]>([
    ['the kit of the new volume in a new folder of src/', { 'src/extras/vol-3/tips.tsx': TIPS_TSX, 'src/extras/vol-3/tips.css': '[data-book="demo/vol-3"] .v3-tips { display: grid; }\n' }],
    ['a series folder that has no volume', { 'src/series/demo-vol-3/tips.tsx': TIPS_TSX }],
    ['a file directly in src/series/', { 'src/series/shared-kit.tsx': TIPS_TSX }],
    ['a file next to the registry in src/volumes/', { 'src/volumes/vol-3-kit.tsx': TIPS_TSX }],
  ])('rejects %s, with no baseline and no exception', (_name, extra) => {
    expect(scanTree(extra, { ...FIXTURE_PREFIXES, 'demo-vol-3': 'dv-' }).layout.length).toBeGreaterThan(0)
  })

  describe('compared with the tree the branch started from', () => {
    const before = scanTree().violations
    const kitInTheVolume = { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/kit/tips.tsx': TIPS_TSX }
    const excuse = { rule: 'volume-files' as const, path: 'src/volumes/demo/vol-3/kit/tips.tsx', adr: '0099', reason: 'The print of volume three has a box the series lacks.' }

    it('accepts a new palette volume and a new look in the series', () => {
      expect(addedSince(scanTree(demoVolume('vol-3')).violations, before, [])).toEqual([])
    })

    it('rejects a violation the branch adds, which no baseline number of the branch can hide', () => {
      expect(addedSince(scanTree(kitInTheVolume).violations, before, [])).toEqual(['volume-files: demo: was 0, now 1', 'volume-imports: demo: was 0, now 1'])
    })

    it('ignores an exception the branch wrote for itself: an exception counts once main has it', () => {
      const after = scanTree(kitInTheVolume).violations
      expect(addedSince(after, before, [])).toContain('volume-files: demo: was 0, now 1')
      expect(addedSince(after, before, [excuse])).not.toContain('volume-files: demo: was 0, now 1')
    })

    it('rejects a series that is born on the branch, and accepts it once main has registered its prefix', () => {
      const known = [...scanTree().series.keys()]
      const fresh = {
        'src/volumes/fresh/first/index.ts': "import './styles/palette.css'\n",
        'src/volumes/fresh/first/manifest.ts': "export const manifest = { templateKey: 'fresh/first' }\n",
        'src/volumes/fresh/first/styles/palette.css': '[data-ebook-root][data-book="fresh/first"] .fr-card { display: grid; }\n',
      }
      const withFresh = [...scanTree(fresh, { ...FIXTURE_PREFIXES, fresh: 'fr-' }).series.keys()]
      expect(unregisteredSeries(withFresh, known, known)).toEqual(['fresh'])
      expect(unregisteredSeries(withFresh, known, [...known, 'fresh'])).toEqual([])
      expect(unregisteredSeries([...scanTree(demoVolume('vol-3')).series.keys()], known, [])).toEqual([])
    })

    it('holds a file of a series or a volume to 300 lines, and one that was longer to the length main had', () => {
      const kit = 'src/series/demo/kit.tsx'
      expect(overgrownBookFiles({ [kit]: 300 }, {})).toEqual([])
      expect(overgrownBookFiles({ [kit]: 301 }, {})).toEqual([`${kit}: 301 lines, the limit is 300`])
      expect(overgrownBookFiles({ [kit]: 464 }, { [kit]: 464 })).toEqual([])
      expect(overgrownBookFiles({ [kit]: 310 }, { [kit]: 464 })).toEqual([])
      expect(overgrownBookFiles({ [kit]: 465 }, { [kit]: 464 })).toEqual([`${kit}: 465 lines, the limit is 464 (its length on main)`])
      expect(overgrownBookFiles({ 'src/series/demo/kit-2.tsx': 464 }, { [kit]: 464 })).toHaveLength(1)
    })

    it('measures the files of the books, not those of Core', () => {
      const long = 'export const filler = 1\n'.repeat(301)
      const sizes = scanTree({ 'src/series/demo/long.tsx': long, 'src/volumes/demo/vol-1/styles/long.css': long, 'src/core/long.ts': long }).sizes
      expect(Object.keys(sizes).filter((rel) => sizes[rel] === 301).sort()).toEqual(['src/series/demo/long.tsx', 'src/volumes/demo/vol-1/styles/long.css'])
      expect(sizes['src/core/long.ts']).toBeUndefined()
    })

    it('lets the files of a series trade a violation, and lets the count fall', () => {
      const debt = scanTree({ 'src/series/demo/old.css': '[data-book="demo/vol-1"] .demo-old { display: grid; }\n' }).violations
      const moved = scanTree({ 'src/series/demo/new.css': '[data-book="demo/vol-1"] .demo-old { display: grid; }\n' }).violations
      expect(addedSince(moved, debt, [])).toEqual([])
      expect(addedSince(before, debt, [])).toEqual([])
      expect(addedSince(debt, before, [])).toEqual(['series-targets-one-volume: demo: was 0, now 1'])
    })
  })

  it('turns the volume rules on the day a one-volume series gets its second volume', () => {
    const second = {
      'src/volumes/solo/second/index.ts': "import './styles/palette.css'\n",
      'src/volumes/solo/second/manifest.ts': "export const manifest = { templateKey: 'solo/second' }\n",
      'src/volumes/solo/second/styles/palette.css': '[data-ebook-root][data-book="solo/second"] { --eb-accent: #123; --solo-edge: #000; }\n',
    }
    const kitLeftInTheFirstVolume = scanTree(second)
    expect(kitLeftInTheFirstVolume.violations['volume-files']).toEqual([expect.stringContaining('src/volumes/solo/only/kit/kit.tsx')])
    expect(kitLeftInTheFirstVolume.violations['volume-css-tokens-only']).not.toEqual([])

    const kitMovedToTheSeries = scanTree({
      ...second,
      'src/series/solo/kit.tsx': 'export const soloKit = defineEbookKit({})\nexport function SoloFrame() { return <div className="solo-frame" /> }\n',
      'src/series/solo/series.css': '[data-ebook-root][data-book^="solo/"] .solo-frame { display: grid; border-color: var(--solo-edge); }\n',
      'src/volumes/solo/only/kit/kit.tsx': null,
      'src/volumes/solo/only/index.ts': "import '../../../series/solo/series.css'\nimport './styles/palette.css'\nimport { soloKit } from '../../../series/solo/kit.tsx'\n\nexport const volume = { kit: soloKit }\n",
      'src/volumes/solo/only/styles/palette.css': '[data-ebook-root][data-book="solo/only"] { --eb-accent: #456; --solo-edge: #000; }\n',
    })
    expect(everyFinding(kitMovedToTheSeries)).toEqual([])
  })
})

function actualOf(part: Partial<SeriesConformanceConfig['baseline']>): SeriesConformanceConfig['baseline'] {
  return { ...(Object.fromEntries(SERIES_RULE_IDS.map((rule) => [rule, {}])) as SeriesConformanceConfig['baseline']), ...part }
}
