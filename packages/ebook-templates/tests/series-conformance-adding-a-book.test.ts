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
    [`${dir}/index.ts`]: `import '../../../series/demo/series.css'\nimport './styles/palette.css'\nimport { demoSeriesKit } from '../../../series/demo/kit.tsx'\nimport { manifest } from './manifest.ts'\n\nexport const volume = { ...manifest, kit: demoSeriesKit }\n`,
    [`${dir}/manifest.ts`]: `export const manifest = { templateKey: 'demo/${volume}' }\n`,
    [`${dir}/styles/palette.css`]: `[data-ebook-root][data-book="demo/${volume}"] { --eb-accent: #d81b55; --demo-band: #eee; }\n`,
  }
}

function soloVolume(volume: string): Record<string, string> {
  const dir = `src/volumes/solo/${volume}`
  return {
    [`${dir}/index.ts`]: `import '../../../series/solo/series.css'\nimport './styles/palette.css'\nimport { soloKit } from '../../../series/solo/kit.tsx'\nimport { manifest } from './manifest.ts'\n\nexport const volume = { ...manifest, kit: soloKit }\n`,
    [`${dir}/manifest.ts`]: `export const manifest = { templateKey: 'solo/${volume}' }\n`,
    [`${dir}/styles/palette.css`]: `[data-ebook-root][data-book="solo/${volume}"] { --eb-accent: #456; --solo-edge: #000; }\n`,
  }
}

/** Core, the series `demo` with two palette volumes, and the one-volume series `solo`: one palette volume, its kit in the series. */
const BASE_TREE: Record<string, string> = {
  'src/css.d.ts': "declare module '*.css'\n",
  'src/core/styles/primitives.css': '[data-ebook-root] { --eb-paper: #fff; }\n[data-ebook-root] .eb-page { background: var(--eb-paper); color: var(--eb-accent); }\n',
  'src/core/kit/context.tsx': 'export function useEbookRenderContext() { return { templateKey: undefined as string | undefined } }\n',
  'src/series/demo/series.css': '[data-ebook-root][data-book^="demo/"] .demo-banner { background: var(--demo-band); }\n',
  'src/series/demo/kit.tsx': 'export const demoSeriesKit = {}\n',
  'src/volumes/registry.ts': 'export const registry = []\n',
  ...demoVolume('vol-1'),
  ...demoVolume('vol-2'),
  'src/series/solo/series.css': '[data-ebook-root][data-book^="solo/"] .solo-frame { display: grid; border-color: var(--solo-edge); }\n',
  'src/series/solo/kit.tsx': 'export const soloKit = defineEbookKit({})\nexport function SoloFrame() { return <div className="solo-frame" /> }\n',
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

  it('accepts a new series from its first volume: the kit in the series, the volume as three files, once its prefix is declared', () => {
    const fresh = {
      'src/series/fresh/series.css': '[data-ebook-root][data-book^="fresh/"] .fr-card { display: grid; border-color: var(--fr-edge); }\n',
      'src/series/fresh/kit.tsx': 'export const freshKit = defineEbookKit({})\n',
      'src/volumes/fresh/first/index.ts': "import '../../../series/fresh/series.css'\nimport './styles/palette.css'\nimport { freshKit } from '../../../series/fresh/kit.tsx'\nimport { manifest } from './manifest.ts'\n\nexport const volume = { ...manifest, kit: freshKit }\n",
      'src/volumes/fresh/first/manifest.ts': "export const manifest = { templateKey: 'fresh/first' }\n",
      'src/volumes/fresh/first/styles/palette.css': '[data-ebook-root][data-book="fresh/first"] { --eb-accent: #123; --fr-edge: #000; }\n',
    }
    expect(everyFinding(scanTree(fresh, { ...FIXTURE_PREFIXES, fresh: 'fr-' }))).toEqual([])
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
    ['a kit the new volume builds itself', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/index.ts': "import { demoSeriesKit } from '../../../series/demo/kit.tsx'\n\nexport const kit = extendEbookKit(demoSeriesKit, {})\n" }, 'volume-imports'],
    ['a component the new volume defines through a helper the series re-exports', { 'src/series/demo/h.ts': "export { createElement as h } from 'react'\n", ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/index.ts': "import { h } from '../../../series/demo/h.ts'\n\nexport const Tips = (props: { label: string }) => h('div', { className: 'demo-tips' }, props.label)\n" }, 'volume-imports'],
    ['a Core component the new volume wires into its kit itself', { 'src/core/blocks/tips.tsx': 'export function Tips() { return null }\n', ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/index.ts': "import { Tips } from '../../../core/blocks/tips.tsx'\nimport { demoSeriesKit } from '../../../series/demo/kit.tsx'\n\nexport const volume = { kit: { ...demoSeriesKit, Tips } }\n" }, 'volume-imports'],
    ['the kit of another series', { ...demoVolume('vol-3'), 'src/volumes/demo/vol-3/index.ts': "export { soloKit } from '../../../series/solo/kit.tsx'\n" }, 'volume-imports'],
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

  it('adds the second volume of a one-volume series as three files, since the first one already keeps its kit in the series', () => {
    expect(everyFinding(scanTree(soloVolume('second')))).toEqual([])
  })
})
