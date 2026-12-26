import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { type SeriesConformanceScan, collectSeriesConformance } from './series-conformance-checks.ts'
import { addedSince, overgrownBookFiles, unregisteredSeries } from './series-conformance-compare.ts'
import { SERIES_RULE_IDS, type SeriesViolations } from './series-conformance-types.ts'

const FIXTURE_PREFIXES = { demo: 'demo-', solo: 'solo-' }

function demoVolume(volume: string): Record<string, string> {
  const dir = `src/volumes/demo/${volume}`
  return {
    [`${dir}/index.ts`]: `import { demoSeriesKit } from '../../../series/demo/index.ts'\nimport './styles/palette.css'\nimport { manifest } from './manifest.ts'\n\nexport const volume = { ...manifest, kit: demoSeriesKit }\n`,
    [`${dir}/manifest.ts`]: `export const manifest = { templateKey: 'demo/${volume}' }\n`,
    [`${dir}/styles/palette.css`]: `[data-ebook-root][data-book="demo/${volume}"] { --eb-accent: #d81b55; --demo-band: #eee; }\n`,
  }
}

function soloVolume(volume: string): Record<string, string> {
  const dir = `src/volumes/solo/${volume}`
  return {
    [`${dir}/index.ts`]: `import { soloSeriesKit } from '../../../series/solo/index.ts'\nimport './styles/palette.css'\nimport { manifest } from './manifest.ts'\n\nexport const volume = { ...manifest, kit: soloSeriesKit }\n`,
    [`${dir}/manifest.ts`]: `export const manifest = { templateKey: 'solo/${volume}' }\n`,
    [`${dir}/styles/palette.css`]: `[data-ebook-root][data-book="solo/${volume}"] { --eb-accent: #456; --solo-edge: #000; }\n`,
  }
}

/** index.ts of a series whose only stylesheet is styles/series.css and whose kit.tsx exports `names`. */
const seriesDoor = (...names: string[]) => `import './styles/series.css'\n\nexport { ${names.join(', ')} } from './kit.tsx'\n`

/** Core, the series `demo` with two palette volumes, and the one-volume series `solo`: one palette volume, its kit in the series. Both series keep the skeleton of ADR-0015. */
const BASE_TREE: Record<string, string> = {
  'src/css.d.ts': "declare module '*.css'\n",
  'src/core/styles/primitives.css': '[data-ebook-root] { --eb-paper: #fff; }\n[data-ebook-root] .eb-page { background: var(--eb-paper); color: var(--eb-accent); }\n',
  'src/core/kit/context.tsx': 'export function useEbookRenderContext() { return { templateKey: undefined as string | undefined } }\n',
  'src/core/strategies/contracts.ts': 'export interface EbookStrategies {\n  readonly pageLayout: unknown\n  readonly question: unknown\n  readonly text?: unknown\n}\n',
  'src/series/demo/styles/series.css': '[data-ebook-root][data-book^="demo/"] .demo-banner { background: var(--demo-band); }\n',
  'src/series/demo/kit.tsx': 'export const demoSeriesKit = {}\n',
  'src/series/demo/index.ts': seriesDoor('demoSeriesKit'),
  'src/volumes/registry.ts': 'export const registry = []\n',
  ...demoVolume('vol-1'),
  ...demoVolume('vol-2'),
  'src/series/solo/styles/series.css': '[data-ebook-root][data-book^="solo/"] .solo-frame { display: grid; border-color: var(--solo-edge); }\n',
  'src/series/solo/kit.tsx': 'export const soloSeriesKit = defineEbookKit({})\nexport function SoloFrame() { return <div className="solo-frame" /> }\n',
  'src/series/solo/index.ts': seriesDoor('soloSeriesKit'),
  ...soloVolume('only'),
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
    return collectSeriesConformance(root, prefixes, { webFiles: [], lightSchemes: ['scheme-paper', 'scheme-sepia'] })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

function everyFinding(result: SeriesConformanceScan): string[] {
  return [...SERIES_RULE_IDS.flatMap((rule) => result.violations[rule].map((message) => `${rule}: ${message}`)), ...result.layout, ...result.problems]
}

const FRESH_PREFIXES = { ...FIXTURE_PREFIXES, fresh: 'fr-' }
const FRESH_CSS = '[data-ebook-root][data-book^="fresh/"] .fr-card { display: grid; border-color: var(--fr-edge); }\n'
/** The series `fresh` in the skeleton of ADR-0015: its kit, its stylesheet in styles/, its door. */
const FRESH_SERIES = {
  'src/series/fresh/styles/series.css': FRESH_CSS,
  'src/series/fresh/kit.tsx': 'export const freshSeriesKit = defineEbookKit({})\n',
  'src/series/fresh/index.ts': seriesDoor('freshSeriesKit'),
}
const FRESH_INDEX = "import { freshSeriesKit } from '../../../series/fresh/index.ts'\nimport './styles/palette.css'\nimport { manifest } from './manifest.ts'\n\nexport const volume = { ...manifest, kit: freshSeriesKit }\n"

function freshVolume(indexTs: string): Record<string, string> {
  return {
    'src/volumes/fresh/first/index.ts': indexTs,
    'src/volumes/fresh/first/manifest.ts': "export const manifest = { templateKey: 'fresh/first' }\n",
    'src/volumes/fresh/first/styles/palette.css': '[data-ebook-root][data-book="fresh/first"] { --eb-accent: #123; --fr-edge: #000; }\n',
  }
}

const TIPS_TSX = "import type { ReactNode } from 'react'\n\nexport function Vol3Tips({ children }: { children: ReactNode }) {\n  return <div className=\"v3-tips\">{children}</div>\n}\n"
const SERIES_READS_KEY = (test: string) =>
  `import { useEbookRenderContext } from '../../../core/kit/context.tsx'\n\nexport function DemoTips() {\n  const { templateKey } = useEbookRenderContext()\n  return ${test} ? <div className="demo-tips" /> : null\n}\n`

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
      'src/series/demo/kit.tsx': "export const demoSeriesKit = {}\nexport function createDemoSeriesKit(options: { opener: 'plain' | 'ring' }) { return { ...demoSeriesKit, options } }\n",
      'src/series/demo/index.ts': seriesDoor('createDemoSeriesKit', 'demoSeriesKit'),
      'src/series/demo/styles/series.css':
        '[data-ebook-root][data-book^="demo/"] .demo-banner { background: var(--demo-band); }\n[data-ebook-root][data-book^="demo/"] [data-demo-opener="ring"] .demo-opener { border-radius: 50%; border-color: var(--demo-ring, currentColor); }\n',
      ...demoVolume('vol-3'),
      'src/volumes/demo/vol-3/index.ts':
        "import { createDemoSeriesKit } from '../../../series/demo/index.ts'\nimport './styles/palette.css'\nimport { manifest } from './manifest.ts'\n\nexport const volume = { ...manifest, kit: createDemoSeriesKit({ opener: 'ring' }) }\n",
      'src/volumes/demo/vol-3/styles/palette.css': '[data-ebook-root][data-book="demo/vol-3"] { --eb-accent: #0a5; --demo-band: #eee; --demo-ring: #0a5; }\n',
    })
    expect(everyFinding(result)).toEqual([])
  })

  it('accepts a new series from its first volume: the kit in the series, the volume as three files, once its prefix is declared', () => {
    const fresh = { ...FRESH_SERIES, ...freshVolume(FRESH_INDEX) }
    expect(everyFinding(scanTree(fresh, FRESH_PREFIXES))).toEqual([])
    expect(scanTree(fresh).problems).toEqual(['series-conformance.json: series "fresh" has no classPrefix'])
  })

  it('holds the only volume of a series to the volume rules: no series waits for a second volume to move its kit', () => {
    const kitInTheOnlyVolume = scanTree(
      {
        'src/volumes/fresh/first/index.ts': "import '@fontsource/hi-melody/400.css'\nimport './styles/palette.css'\nexport { freshKit } from './kit/kit.tsx'\n",
        'src/volumes/fresh/first/manifest.ts': "export const manifest = { templateKey: 'fresh/first' }\n",
        'src/volumes/fresh/first/styles/palette.css': '[data-ebook-root][data-book="fresh/first"] .fr-card { display: grid; --fr-unread: #000; }\n',
        'src/volumes/fresh/first/kit/kit.tsx': 'export const freshKit = defineEbookKit({})\n',
      },
      { ...FIXTURE_PREFIXES, fresh: 'fr-' },
    ).violations
    expect(kitInTheOnlyVolume['volume-files']).toEqual([expect.stringContaining('src/volumes/fresh/first/kit/kit.tsx')])
    expect(kitInTheOnlyVolume['volume-css-tokens-only']).toEqual([expect.stringContaining('sets display')])
    expect(kitInTheOnlyVolume['volume-imports']).toEqual([expect.stringContaining('@fontsource/hi-melody/400.css'), expect.stringContaining('calls defineEbookKit')])
    expect(kitInTheOnlyVolume['volume-token-table']).toEqual([expect.stringContaining('sets --fr-unread'), expect.stringContaining('lacks --eb-accent')])
  })

  it.each<[string, Record<string, string>, string]>([
    ['a kit folder inside the new volume', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/kit/tips.tsx': TIPS_TSX }, 'volume-files'],
    ['a second stylesheet inside the new volume', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/styles/boxes.css': '[data-book="demo/vol-3"] { --demo-band: #000; }\n' }, 'volume-files'],
    ['a file next to the volume folders of the series', { 'src/volumes/demo/shared-kit.tsx': TIPS_TSX }, 'volume-files'],
    ['drawing CSS in the palette of the new volume', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/styles/palette.css': '[data-ebook-root][data-book="demo/vol-3"] { --eb-accent: #000; --demo-band: #eee; }\n[data-book="demo/vol-3"] .demo-tips { display: grid; }\n' }, 'volume-css-tokens-only'],
    ['a font imported by the new volume', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/index.ts': "import '@fontsource/hi-melody/400.css'\nimport './styles/palette.css'\n" }, 'volume-imports'],
    ['a kit the new volume builds itself', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/index.ts': "import { demoSeriesKit } from '../../../series/demo/index.ts'\n\nexport const kit = extendEbookKit(demoSeriesKit, {})\n" }, 'volume-imports'],
    ['a component the new volume defines through a helper the series re-exports', { 'src/series/demo/h.ts': "export { createElement as h } from 'react'\n", ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/index.ts': "import { h } from '../../../series/demo/h.ts'\n\nexport const Tips = (props: { label: string }) => h('div', { className: 'demo-tips' }, props.label)\n" }, 'volume-imports'],
    ['a Core component the new volume wires into its kit itself', { 'src/core/blocks/tips.tsx': 'export function Tips() { return null }\n', ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/index.ts': "import { Tips } from '../../../core/blocks/tips.tsx'\nimport { demoSeriesKit } from '../../../series/demo/index.ts'\n\nexport const volume = { kit: { ...demoSeriesKit, Tips } }\n" }, 'volume-imports'],
    ['the kit of another series', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/index.ts': "export { soloSeriesKit } from '../../../series/solo/index.ts'\n" }, 'volume-imports'],
    ['a token of the new volume that nothing reads', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/styles/palette.css': '[data-ebook-root][data-book="demo/vol-3"] { --eb-accent: #000; --demo-band: #eee; --v3-note-paper: #fcfcc9; }\n' }, 'volume-token-table'],
    ['a new volume without a token the series needs', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/styles/palette.css': '[data-ebook-root][data-book="demo/vol-3"] { --eb-accent: #000; }\n' }, 'volume-token-table'],
    ['a class of the series without its prefix', { 'src/series/demo/styles/tips.css': '[data-ebook-root][data-book^="demo/"] .v3-tips { display: grid; }\n' }, 'naming-prefix'],
    ['a class of Core named after a book', { 'src/core/styles/tips.css': '[data-ebook-root] .v3-tips { display: grid; }\n' }, 'naming-prefix'],
    ['series CSS bound to the new volume', { ...demoVolume('vol-3'), 'src/series/demo/styles/tips.css': '[data-ebook-root][data-book="demo/vol-3"] .demo-tips { display: grid; }\n' }, 'series-targets-one-volume'],
    ['Core CSS bound to the new volume', { ...demoVolume('vol-3'), 'src/core/styles/tips.css': '[data-ebook-root][data-book="demo/vol-3"] .eb-page { padding: 3px; }\n' }, 'series-targets-one-volume'],
    ['series code that compares templateKey with the key of the volume', { ...demoVolume('vol-3'), 'src/series/demo/ui/tips.tsx': SERIES_READS_KEY("templateKey === 'demo/vol-3'") }, 'series-targets-one-volume'],
    ['series code that reads the tail of templateKey', { ...demoVolume('vol-3'), 'src/series/demo/ui/tips.tsx': SERIES_READS_KEY("templateKey?.endsWith('/vol-3')") }, 'series-targets-one-volume'],
    ['series code that derives the volume from a digit of templateKey', { ...demoVolume('vol-3'), 'src/series/demo/ui/tips.tsx': SERIES_READS_KEY('Number(templateKey?.at(-1)) === 3') }, 'series-targets-one-volume'],
    ['series code that writes templateKey into the page for its CSS to select', { ...demoVolume('vol-3'), 'src/series/demo/ui/tips.tsx': SERIES_READS_KEY('templateKey').replace('<div className="demo-tips" />', '<div className="demo-tips" data-demo-vol={templateKey} />'), 'src/series/demo/styles/tips.css': '[data-book^="demo/"] [data-demo-vol$="-3"].demo-tips { display: grid; }\n' }, 'series-targets-one-volume'],
    ['series code that looks the book up in the page', { ...demoVolume('vol-3'), 'src/series/demo/ui/tips.tsx': "export function isVol3(element: HTMLElement) {\n  return element.closest('[data-book$=\"-3\"]') !== null\n}\n" }, 'series-targets-one-volume'],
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
      const sizes = scanTree({ 'src/series/demo/ui/long.tsx': long, 'src/volumes/demo/vol-1/styles/long.css': long, 'src/core/long.ts': long }).sizes
      expect(Object.keys(sizes).filter((rel) => sizes[rel] === 301).sort()).toEqual(['src/series/demo/ui/long.tsx', 'src/volumes/demo/vol-1/styles/long.css'])
      expect(sizes['src/core/long.ts']).toBeUndefined()
    })

    it('lets the files of a series trade a violation, and lets the count fall', () => {
      const debt = scanTree({ 'src/series/demo/styles/old.css': '[data-ebook-root][data-book="demo/vol-1"] .demo-old { display: grid; }\n' }).violations
      const moved = scanTree({ 'src/series/demo/styles/new.css': '[data-ebook-root][data-book="demo/vol-1"] .demo-old { display: grid; }\n' }).violations
      expect(addedSince(moved, debt, [])).toEqual([])
      expect(addedSince(before, debt, [])).toEqual([])
      expect(addedSince(debt, before, [])).toEqual(['series-targets-one-volume: demo: was 0, now 1'])
    })
  })

  it('adds the second volume of a one-volume series as three files, since the first one already keeps its kit in the series', () => {
    expect(everyFinding(scanTree(soloVolume('second')))).toEqual([])
  })
})

/** ADR-0015: a series cannot start flat, a volume cannot reach past the door of its series, and the folders of a series import one way. */
describe('the skeleton of a series (ADR-0015), on a tree built for the test', () => {
  const DEMO_BANNER = 'export function DemoBanner() { return <div className="demo-banner" /> }\n'

  it('rejects a new series laid out flat: loose files, no door, its volume reaching into it', () => {
    const flat = scanTree(
      {
        'src/series/fresh/series.css': FRESH_CSS,
        'src/series/fresh/kit.tsx': 'export const freshKit = defineEbookKit({})\n',
        'src/series/fresh/banner.tsx': 'export function FreshBanner() { return <div className="fr-card" /> }\n',
        ...freshVolume("import '../../../series/fresh/series.css'\nimport './styles/palette.css'\nimport { freshKit } from '../../../series/fresh/kit.tsx'\nimport { manifest } from './manifest.ts'\n\nexport const volume = { ...manifest, kit: freshKit }\n"),
      },
      FRESH_PREFIXES,
    ).violations
    expect(flat['series-layout']).toEqual([expect.stringContaining('src/series/fresh/banner.tsx: has no place'), expect.stringContaining('src/series/fresh/series.css: has no place')])
    expect(flat['series-door']).toEqual([
      expect.stringContaining('imports "../../../series/fresh/series.css"; a volume reaches its series only through src/series/fresh/index.ts'),
      expect.stringContaining('imports "../../../series/fresh/kit.tsx"; a volume reaches its series only through src/series/fresh/index.ts'),
    ])
    expect(flat['series-names']).toEqual([expect.stringContaining('src/series/fresh/kit.tsx: exports neither freshSeriesKit nor createFreshSeriesKit'), expect.stringContaining('src/series/fresh: has no index.ts')])
  })

  it('rejects a series whose volume keeps no file in src/series/: the kit of a volume comes from its series', () => {
    const noSeries = scanTree(freshVolume("import './styles/palette.css'\nimport { manifest } from './manifest.ts'\n\nexport const volume = { ...manifest }\n"), FRESH_PREFIXES).violations
    expect(noSeries['series-names']).toEqual([expect.stringContaining('src/series/fresh: has no kit.tsx'), expect.stringContaining('src/series/fresh: has no index.ts')])
  })

  it.each<[string, Record<string, string>, string, string]>([
    ['a volume that imports a component of its series past the door', { 'src/series/demo/ui/banner.tsx': DEMO_BANNER, ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/index.ts': "import { demoSeriesKit } from '../../../series/demo/index.ts'\nimport './styles/palette.css'\nimport { DemoBanner } from '../../../series/demo/ui/banner.tsx'\n\nexport const volume = { kit: demoSeriesKit, DemoBanner }\n" }, 'series-door', 'src/volumes/demo/vol-3/index.ts: imports "../../../series/demo/ui/banner.tsx"'],
    ['a volume that loads its palette before the CSS of its series', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/index.ts': "import './styles/palette.css'\nimport { demoSeriesKit } from '../../../series/demo/index.ts'\n\nexport const volume = { kit: demoSeriesKit }\n" }, 'series-door', 'imports ./styles/palette.css before the door of its series'],
    ['a manifest that imports the door of the kit, which the registry would then load with every book', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/manifest.ts': "import '../../../series/demo/index.ts'\n\nexport const manifest = { templateKey: 'demo/vol-3' }\n" }, 'series-door', 'the manifest of a volume reaches its series only through src/series/demo/schema.ts'],
    ['a registry that loads the kit of a series with every book', { 'src/volumes/registry.ts': "import '../series/demo/kit.tsx'\n\nexport const registry = []\n" }, 'series-door', 'src/volumes/registry.ts: imports "../series/demo/kit.tsx"; the registry reaches a series only through its volumes'],
    ['a registry that loads a whole volume at once', { 'src/volumes/registry.ts': "import './demo/vol-1/index.ts'\n\nexport const registry = []\n" }, 'series-door', 'src/volumes/registry.ts: imports "./demo/vol-1/index.ts" at once'],
    ['a loose file at the root of a series', { 'src/series/demo/banner.tsx': DEMO_BANNER }, 'series-layout', 'src/series/demo/banner.tsx: has no place in the skeleton'],
    ['a folder the skeleton does not have', { 'src/series/demo/helpers/banner.tsx': DEMO_BANNER }, 'series-layout', 'src/series/demo/helpers/banner.tsx: has no place in the skeleton'],
    ['a folder inside a folder of the skeleton', { 'src/series/demo/ui/banners/banner.tsx': DEMO_BANNER }, 'series-layout', 'src/series/demo/ui/banners/banner.tsx: has no place in the skeleton'],
    ['a component in model/', { 'src/series/demo/model/banner.tsx': DEMO_BANNER }, 'series-layout', 'src/series/demo/model/banner.tsx: model/ holds plain .ts files'],
    ['plain TypeScript that imports a component of its series', { 'src/series/demo/ui/banner.tsx': DEMO_BANNER, 'src/series/demo/model/labels.ts': "import type { DemoBanner } from '../ui/banner.tsx'\n\nexport type Banner = typeof DemoBanner\n" }, 'series-layers', 'src/series/demo/model/labels.ts: imports "../ui/banner.tsx" (ui/banner.tsx); inside its series this file may import model/'],
    ['a component that imports the kit of its series', { 'src/series/demo/ui/banner.tsx': "import { demoSeriesKit } from '../kit.tsx'\n\nexport const kitOfBanner = demoSeriesKit\n" }, 'series-layers', 'src/series/demo/ui/banner.tsx: imports "../kit.tsx" (kit.tsx); inside its series this file may import ui/ and model/'],
    ['a strategy file named after no slot of Core', { 'src/series/demo/strategies/exam-strategy.tsx': DEMO_BANNER }, 'series-names', 'src/series/demo/strategies/exam-strategy.tsx: is not named after a strategy of Core (page-layout-strategy, question-strategy, text-strategy)'],
    ['a second kit built outside kit.tsx', { 'src/series/demo/ui/banner.tsx': 'export const otherKit = extendEbookKit({}, {})\n' }, 'series-names', 'src/series/demo/ui/banner.tsx: calls extendEbookKit; the kit of a series is built in kit.tsx only'],
    ['a door that exports a component for the volumes to wire themselves', { 'src/series/demo/ui/banner.tsx': DEMO_BANNER, 'src/series/demo/index.ts': "import './styles/series.css'\n\nexport { demoSeriesKit } from './kit.tsx'\nexport { DemoBanner } from './ui/banner.tsx'\n" }, 'series-names', 'src/series/demo/index.ts: exports DemoBanner; the door exports only names that start with demoSeries or createDemoSeries'],
    ['a custom block with no door for the manifests', { 'src/series/demo/blocks/note.schema.ts': 'export const NOTE_TYPE_ID = "demo/vol-1:note"\n', 'src/series/demo/blocks/note.tsx': 'export function renderNote() { return null }\n' }, 'series-names', 'src/series/demo: has block schemas but no schema.ts'],
  ])('rejects %s', (_name, extra, rule, message) => {
    expect(scanTree(extra).violations[rule as keyof SeriesViolations]).toContainEqual(expect.stringContaining(message))
  })

  it('accepts a series that fills every part of the skeleton', () => {
    const full = scanTree({
      'src/series/demo/fonts.ts': "import '@fontsource/hi-melody/400.css'\nimport './styles/fonts.css'\n",
      'src/series/demo/fonts/Demo.woff2': 'font',
      'src/series/demo/styles/fonts.css': '@font-face { font-family: "Demo"; src: url("../fonts/Demo.woff2"); }\n',
      'src/series/demo/model/labels.ts': "export const LABEL = 'demo'\n",
      'src/series/demo/ui/banner.tsx': "import { LABEL } from '../model/labels.ts'\n\nexport function DemoBanner() { return <div className=\"demo-banner\">{LABEL}</div> }\n",
      'src/series/demo/strategies/question-strategy.tsx': "import { DemoBanner } from '../ui/banner.tsx'\n\nexport const demoQuestionStrategy = { Banner: DemoBanner }\n",
      'src/series/demo/blocks/note.schema.ts': "import { LABEL } from '../model/labels.ts'\n\nexport const NOTE_TYPE_ID = `demo/vol-1:${LABEL}`\n",
      'src/series/demo/blocks/note.tsx': "import { DemoBanner } from '../ui/banner.tsx'\nimport { NOTE_TYPE_ID } from './note.schema.ts'\n\nexport function renderNote() { return <DemoBanner key={NOTE_TYPE_ID} /> }\n",
      'src/series/demo/blocks/renderers.ts': "import { NOTE_TYPE_ID } from './note.schema.ts'\nimport { renderNote } from './note.tsx'\n\nexport const demoSeriesCustomBlockRenderers = { [NOTE_TYPE_ID]: renderNote }\n",
      'src/series/demo/schema.ts': "export { NOTE_TYPE_ID } from './blocks/note.schema.ts'\n",
      'src/series/demo/kit.tsx': "import { demoQuestionStrategy } from './strategies/question-strategy.tsx'\n\nexport const demoSeriesKit = { strategies: { question: demoQuestionStrategy } }\n",
      'src/series/demo/index.ts': "import './fonts.ts'\nimport './styles/series.css'\n\nexport { demoSeriesCustomBlockRenderers } from './blocks/renderers.ts'\nexport { demoSeriesKit } from './kit.tsx'\n",
      ...demoVolume('vol-3'),
      'src/volumes/demo/vol-3/index.ts': "import { demoSeriesCustomBlockRenderers, demoSeriesKit } from '../../../series/demo/index.ts'\nimport './styles/palette.css'\nimport { manifest } from './manifest.ts'\n\nexport const volume = { ...manifest, kit: demoSeriesKit, customBlockRenderers: demoSeriesCustomBlockRenderers }\n",
      'src/volumes/demo/vol-3/manifest.ts': "import '../../../series/demo/schema.ts'\n\nexport const manifest = { templateKey: 'demo/vol-3' }\n",
    })
    expect(everyFinding(full)).toEqual([])
  })

  it('counts the faults of the skeleton by series against the tree the branch started from, like every other rule', () => {
    const before = scanTree().violations
    const after = scanTree({ 'src/series/demo/banner.tsx': DEMO_BANNER, ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/index.ts': "import { demoSeriesKit } from '../../../series/demo/kit.tsx'\n\nexport const volume = { kit: demoSeriesKit }\n" }).violations
    expect(addedSince(after, before, [])).toEqual(['series-door: demo: was 0, now 1', 'series-layout: demo: was 0, now 1', 'volume-kit-from-door: demo: was 0, now 1'])
  })

  it('reports a tree whose strategy slots it cannot read, instead of letting every strategy file through', () => {
    expect(scanTree({ 'src/core/strategies/contracts.ts': null }).problems).toEqual(['src/core/strategies/contracts.ts: no key of interface EbookStrategies could be read; the names of the files in strategies/ are checked against them'])
    expect(scanTree({ 'src/core/strategies/contracts.ts': 'export interface Other {}\n' }).problems).toHaveLength(1)
  })
})
