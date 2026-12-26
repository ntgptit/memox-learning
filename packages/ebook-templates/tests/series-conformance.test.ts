import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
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
  compareWithBaseline,
  countByPath,
  validateExceptions,
  type SeriesConformanceConfig,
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
    expect(scan.multiVolumeSeries).not.toContain('topik')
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
    expect(checkSeriesTargetsOneVolume(code, "const headphone = templateKey === 'demo/vol-2'", 'demo')).toHaveLength(1)
    expect(checkSeriesTargetsOneVolume(code, "export const RULE_BOX_TYPE_ID = 'demo/vol-1:rule-box'", 'demo')).toEqual([])
    expect(checkSeriesTargetsOneVolume(code, "import { x } from '../../series/demo/kit.tsx'\nconst sel = '[data-book^=\"demo/\"]'", 'demo')).toEqual([])

    const volumes = ['vol-1', 'vol-4']
    expect(checkSeriesTargetsOneVolume(code, "if (templateKey.endsWith('vol-4')) return <Tips />", 'demo', volumes)).toHaveLength(1)
    expect(checkSeriesTargetsOneVolume(code, 'const byVolume = { "vol-1": Plain, "vol-4": Tips }', 'demo', volumes)).toHaveLength(2)
    expect(checkSeriesTargetsOneVolume(code, "const tone = 'vol-40'\nconst file = './vol-4.css'", 'demo', volumes)).toEqual([])
    expect(checkSeriesTargetsOneVolume(css, '[data-book^="demo/"] [data-demo-volume="vol-4"] .demo-tips { display: grid; }', 'demo', volumes)).toHaveLength(1)
    expect(checkSeriesTargetsOneVolume(css, '[data-book^="demo/"] [data-appearance="vol-4-wide"] .demo-tips { display: grid; }', 'demo', volumes)).toEqual([])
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
    expect(checkPrefixRegistry(['demo'], { demo: 'demo-', gone: 'gone-' })).toHaveLength(1)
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

  if (updateBaseline) {
    it('rewrites the baseline, and only downwards', () => {
      const { worse } = compareWithBaseline(actual, config.baseline)
      expect(worse, 'a baseline never grows: fix the violation, or add an exception with an ADR (ADR-0014)').toEqual([])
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

  it('keeps Korean General, the series every volume of which is a palette, at zero', () => {
    const lines = SERIES_RULE_IDS.flatMap((rule) => afterExceptions[rule].filter((message) => /^src\/(?:series|volumes)\/korean-general\//.test(message)))
    expect(lines).toEqual([])
  })
})

function actualOf(part: Partial<SeriesConformanceConfig['baseline']>): SeriesConformanceConfig['baseline'] {
  return { ...(Object.fromEntries(SERIES_RULE_IDS.map((rule) => [rule, {}])) as SeriesConformanceConfig['baseline']), ...part }
}
