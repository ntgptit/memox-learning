
import { describe, expect, it } from 'vitest'

import { applyExceptions, baselineCeiling, compareTotals, compareWithBaseline, totalsBySeries, validateExceptions } from './series-conformance-compare.ts'
import { checkCoreClassNames, checkNamingPrefix, checkPrefixRegistry, checkSeriesTargetsOneVolume, checkSourceLayout, checkVolumeCssTokensOnly, checkVolumeFile, checkVolumeImports, checkVolumeTokenTable } from './series-conformance-rules.ts'
import { ABSOLUTE_RULE_IDS, SERIES_RULE_IDS, type SeriesConformanceConfig, type SeriesViolations } from './series-conformance-types.ts'

function actualOf(part: Partial<SeriesConformanceConfig['baseline']>): SeriesConformanceConfig['baseline'] {
  return { ...(Object.fromEntries(SERIES_RULE_IDS.map((rule) => [rule, {}])) as SeriesConformanceConfig['baseline']), ...part }
}

/** ADR-0014, rule by rule: each one on a sample that breaks it and on one that does not. */
describe('series conformance (ADR-0014): the rules, each on a sample', () => {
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

  it('layout: src/ holds core/, series/, volumes/, css.d.ts and the ./schema door, and no other file or folder', () => {
    const volumes = new Map([['demo', ['v1']]])
    const tree = ['src/core/schema/index.ts', 'src/series/demo/kit.tsx', 'src/volumes/demo/v1/index.ts', 'src/volumes/registry.ts', 'src/css.d.ts']
    expect(checkSourceLayout([...tree, 'src/schema.ts'], volumes)).toEqual([])
    expect(checkSourceLayout([...tree, 'src/renderer.ts'], volumes)).toEqual([expect.stringContaining('src/renderer.ts: src/ holds core/, series/, volumes/, css.d.ts and schema.ts')])
    expect(checkSourceLayout([...tree, 'src/schema/index.ts'], volumes)).toEqual([expect.stringContaining('src/schema: src/ holds')])
    expect(checkSourceLayout([...tree, 'src/volumes/schema.ts'], volumes)).toEqual([expect.stringContaining('src/volumes/ holds registry.ts and one folder per series')])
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

  it('series-targets-one-volume: a volume folder named by a number is known by its whole key, never by the bare number', () => {
    const css = (selector: string) => checkSeriesTargetsOneVolume('src/series/demo/a.css', `${selector} { color: red; }`, 'demo', ['1', 'vol-2'])
    expect(css('[data-ebook-root][data-book^="demo/"] [data-frame-column="1"] [data-demo-syllables="1"]')).toEqual([])
    expect(css('[data-ebook-root][data-book^="demo/"] [data-demo-grid="2/1"]')).toEqual([])
    expect(css('[data-ebook-root][data-book="demo/1"] .demo-card')).toHaveLength(1)
    expect(css('[data-ebook-root][data-book^="demo/"] [data-demo-of="demo/1"]')).toHaveLength(1)
    expect(css('[data-ebook-root][data-book^="demo/"] [data-demo-of="vol-2"]')).toHaveLength(1)

    const code = (source: string) => checkSeriesTargetsOneVolume('src/series/demo/kit.tsx', source, 'demo', ['1', 'vol-2'])
    expect(code("const span = { colSpan: '1', rows: \"1\" }")).toEqual([])
    expect(code("if (key === 'demo/1') return null")).toHaveLength(1)
    expect(code("if (volume === 'vol-2') return null")).toHaveLength(1)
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

  it('holds a rewritten baseline to the file, and a rule the file does not list yet to what the tree of main holds under it', () => {
    const { 'series-layout': _unlisted, ...file } = actualOf({ 'volume-files': { 'src/volumes/demo/vol-1/kit/a.tsx': 2 } })
    const onMain = actualOf({ 'volume-files': { 'src/volumes/demo/vol-1/kit/a.tsx': 9 }, 'series-layout': { 'src/series/demo/a.tsx': 2, 'src/series/demo/b.tsx': 1, 'src/series/other/x.css': 4 } })

    const { ceiling, unseeded } = baselineCeiling(file, onMain)
    expect(unseeded).toEqual([])
    expect(ceiling['volume-files']).toEqual({ demo: 2 })
    expect(ceiling['series-layout']).toEqual({ demo: 3, other: 4 })

    const cleaned = totalsBySeries(actualOf({ 'volume-files': { 'src/volumes/demo/vol-1/kit/a.tsx': 2 }, 'series-layout': { 'src/series/other/y.css': 4 } }))
    expect(compareTotals(cleaned, ceiling)).toEqual([])
    const grown = totalsBySeries(actualOf({ 'volume-files': { 'src/volumes/demo/vol-1/kit/a.tsx': 3 }, 'series-layout': { 'src/series/demo/a.tsx': 4, 'src/series/fresh/a.tsx': 1 } }))
    expect(compareTotals(grown, ceiling)).toEqual(['series-layout: demo: was 3, now 4', 'series-layout: fresh: was 0, now 1', 'volume-files: demo: was 2, now 3'])
  })

  it('gives a rule new to the baseline no first numbers when the tree of main cannot be read', () => {
    const { 'series-layout': _unlisted, ...file } = actualOf({})
    expect(baselineCeiling(file, null).unseeded).toEqual(['series-layout'])
    expect(baselineCeiling(actualOf({}), null).unseeded).toEqual([])
  })

  it('declares one prefix per series, and no two owners share one', () => {
    expect(checkPrefixRegistry(['demo', 'other'], { demo: 'demo-' })).toHaveLength(1)
    expect(checkPrefixRegistry(['demo'], { demo: 'demo-', soon: 'soon-' })).toEqual([])
    expect(checkPrefixRegistry(['demo'], { demo: 'demo-', soon: 'demo-' })).toHaveLength(1)
    expect(checkPrefixRegistry(['demo'], { demo: 'eb-' })).toHaveLength(1)
    expect(checkPrefixRegistry(['demo'], { demo: 'demo' })).toHaveLength(1)
    expect(checkPrefixRegistry(['demo', 'other'], { demo: 'dm-', other: 'dm-' })).toHaveLength(1)
    expect(checkPrefixRegistry(['demo', 'other'], { demo: 'demo-', other: 'oth-' })).toEqual([])
  })

  it('accepts an exception only with a known rule, a path that still breaks it, a reason and an existing ADR', () => {
    const none = Object.fromEntries(SERIES_RULE_IDS.map((rule) => [rule, [] as string[]])) as SeriesViolations
    const found = { ...none, 'volume-files': ['src/volumes/demo/vol-1/sheet/profile.ts: a volume holds only …'] }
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

  it('takes no exception for a rule that has no baseline either: the nine checks of ADR-0011 that never had an allowance, the rules whose debt reached zero (core-names-book, core-strategy-from-kit, css-dom-coupling, css-specificity-tie, naming-prefix), and two of ADR-0016', () => {
    expect([...ABSOLUTE_RULE_IDS].sort()).toEqual(
      ['book-reads-children', 'core-css-containment', 'core-names-book', 'core-reads-appearance', 'core-strategy-from-kit', 'css-dom-coupling', 'css-specificity-tie', 'dark-on-light-paper', 'grade-only-in-grading', 'imports-followable', 'kit-built-by-builder', 'layer-imports', 'naming-prefix', 'strategy-flags', 'volume-css-scope', 'web-imports-fixtures'],
    )
    const none = Object.fromEntries(SERIES_RULE_IDS.map((rule) => [rule, [] as string[]])) as SeriesViolations
    for (const rule of ABSOLUTE_RULE_IDS) {
      const path = 'src/core/blocks/all.ts'
      const problems = validateExceptions([{ rule, path, adr: '0016', reason: 'The blocks of this folder are listed by the bundler.' }], { ...none, [rule]: [`${path}: a finding`] }, () => true)
      expect(problems, rule).toEqual([`exception ${rule} @ ${path}: this rule takes no exception; fix the finding`])
    }
  })
})
