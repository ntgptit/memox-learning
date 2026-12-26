import { describe, expect, it } from 'vitest'

import {
  checkRegistryImports,
  checkSeriesDoor,
  checkSeriesLayers,
  checkSeriesLayout,
  checkSeriesNames,
  seriesExportStem,
  seriesPlaceOf,
  seriesRef,
  strategySlotsOf,
} from './series-conformance-skeleton.ts'

const SLOTS = ['page-layout', 'question', 'write-surface', 'audio-trigger']

/** A series that follows the skeleton, with one custom block; `extra` adds or replaces files, null removes one. */
function demoSeries(extra: Record<string, string | null> = {}): ReadonlyMap<string, string> {
  const files: Record<string, string | null> = {
    'index.ts': "import './fonts.ts'\nimport './styles/series.css'\n\nexport { demoSeriesCustomBlockRenderers } from './blocks/renderers.ts'\nexport { demoSeriesKit } from './kit.tsx'\n",
    'schema.ts': "export { DEMO_CARD_TYPE_ID } from './blocks/card.schema.ts'\n",
    'kit.tsx': "import { DemoBanner } from './ui/banner.tsx'\n\nexport const demoSeriesKit = defineEbookKit({ coreKit: { ChapterHeader: DemoBanner } })\n",
    'fonts.ts': "import '@fontsource/noto-serif-kr/400.css'\n",
    'model/tokens.ts': "export const DEMO_TONES = ['plain', 'ring'] as const\n",
    'ui/banner.tsx': 'export function DemoBanner() { return <div className="demo-banner" /> }\n',
    'strategies/question-strategy.tsx': 'export const demoQuestionStrategy = { id: "demo" }\n',
    'blocks/card.tsx': "import { demoCardSchema } from './card.schema.ts'\n\nexport function renderDemoCard() { return demoCardSchema ? <div /> : null }\n",
    'blocks/card.schema.ts': "import { z } from 'zod'\n\nexport const DEMO_CARD_TYPE_ID = 'demo/vol-1:card'\nexport const demoCardSchema = z.object({})\n",
    'blocks/renderers.ts': "import { DEMO_CARD_TYPE_ID } from './card.schema.ts'\nimport { renderDemoCard } from './card.tsx'\n\nexport const demoSeriesCustomBlockRenderers = { [DEMO_CARD_TYPE_ID]: renderDemoCard }\n",
    'styles/series.css': "@import './banner.css';\n",
    'styles/banner.css': '[data-ebook-root][data-book^="demo/"] .demo-banner { display: grid; }\n',
    ...extra,
  }
  return new Map(Object.entries(files).filter((entry): entry is [string, string] => entry[1] !== null))
}

function names(extra: Record<string, string | null> = {}): string[] {
  return checkSeriesNames({ series: 'demo', files: demoSeries(extra), strategySlots: SLOTS })
}

/** ADR-0015: every series has the same folders, the same file names by role and one direction of imports. */
describe('the skeleton of a series (ADR-0015)', () => {
  describe('places', () => {
    it('reads the series and the inner path of a file', () => {
      expect(seriesRef('src/series/demo/ui/banner.tsx')).toEqual({ series: 'demo', inner: 'ui/banner.tsx' })
      expect(seriesRef('src/volumes/demo/vol-1/index.ts')).toBeNull()
      expect(seriesRef('src/series/loose.ts')).toBeNull()
    })

    it('knows the four root files and the six flat folders, and nothing else', () => {
      expect(['index.ts', 'schema.ts', 'kit.tsx', 'fonts.ts'].map(seriesPlaceOf)).toEqual(['index', 'schema', 'kit', 'fonts-entry'])
      expect(['model/a.ts', 'ui/a.tsx', 'strategies/a.tsx', 'blocks/a.tsx', 'styles/a.css', 'fonts/a.woff2'].map(seriesPlaceOf)).toEqual(['model', 'ui', 'strategies', 'blocks', 'styles', 'fonts'])
      expect(['banner.tsx', 'series.css', 'helpers/a.ts', 'ui/parts/a.tsx', 'index.tsx', 'kit.ts'].map(seriesPlaceOf)).toEqual([null, null, null, null, null, null])
    })

    it('writes the name a series exports under: its id in camelCase', () => {
      expect(seriesExportStem('topik')).toBe('topik')
      expect(seriesExportStem('korean-grammar-in-use')).toBe('koreanGrammarInUse')
    })

    it('reads the strategy slots from the contract of Core, in kebab-case', () => {
      const contract = 'export interface Other { readonly skip: string }\n\nexport interface EbookStrategies {\n  readonly pageLayout: PageLayoutStrategy\n  readonly question: QuestionPresentationStrategy\n  readonly wideTables?: WideTableStrategy\n}\n'
      expect(strategySlotsOf(contract)).toEqual(['page-layout', 'question', 'wide-tables'])
      expect(strategySlotsOf('export const nothing = 1\n')).toEqual([])
    })
  })

  describe('series-layout', () => {
    it.each([
      ['src/series/demo/banner.tsx', 'no place'],
      ['src/series/demo/series.css', 'no place'],
      ['src/series/demo/helpers/dates.ts', 'no place'],
      ['src/series/demo/ui/parts/banner.tsx', 'no place'],
      ['src/series/demo/README.md', 'no place'],
      ['src/series/demo/model/panel.tsx', 'model/'],
      ['src/series/demo/model/card.schema.ts', 'model/'],
      ['src/series/demo/ui/tokens.ts', 'ui/'],
      ['src/series/demo/ui/banner.css', 'ui/'],
      ['src/series/demo/strategies/question.css', 'strategies/'],
      ['src/series/demo/blocks/helpers.ts', 'blocks/'],
      ['src/series/demo/styles/tokens.ts', 'styles/'],
      ['src/series/demo/fonts/faces.css', 'fonts/'],
      ['src/series/demo/fonts/load.ts', 'fonts/'],
    ])('rejects %s', (rel, word) => {
      expect(checkSeriesLayout(rel)).toEqual([expect.stringContaining(word)])
      expect(checkSeriesLayout(rel)[0]).toMatch(new RegExp(`^${rel}: `))
    })

    it('accepts every place of the skeleton, and leaves other trees alone', () => {
      const clean = ['index.ts', 'schema.ts', 'kit.tsx', 'fonts.ts', 'model/tokens.ts', 'ui/banner.tsx', 'strategies/question-strategy.tsx', 'strategies/translations-strategy.ts']
      clean.push('blocks/card.tsx', 'blocks/card.schema.ts', 'blocks/renderers.ts', 'styles/series.css', 'fonts/Demo.woff2', 'fonts/LICENSE.txt')
      expect(clean.flatMap((inner) => checkSeriesLayout(`src/series/demo/${inner}`))).toEqual([])
      expect(checkSeriesLayout('src/volumes/demo/vol-1/kit/kit.tsx')).toEqual([])
      expect(checkSeriesLayout('src/core/kit/builder.ts')).toEqual([])
    })
  })

  describe('series-layers', () => {
    it.each<[string, string, string]>([
      ['model/tokens.ts', "import { DemoBanner } from '../ui/banner.tsx'\n", 'ui/banner.tsx'],
      ['model/tokens.ts', "import type { ReactNode } from 'react'\n", 'react'],
      ['model/tokens.ts', "import { BookTable } from '../../../core/primitives/book-table.tsx'\n", '.tsx'],
      ['ui/banner.tsx', "import { demoQuestionStrategy } from '../strategies/question-strategy.tsx'\n", 'strategies/question-strategy.tsx'],
      ['ui/banner.tsx', "import type { Q } from '../strategies/question-strategy.tsx'\n", 'strategies/question-strategy.tsx'],
      ['ui/banner.tsx', "import { renderDemoCard } from '../blocks/card.tsx'\n", 'blocks/card.tsx'],
      ['ui/banner.tsx', "import { demoSeriesKit } from '../kit.tsx'\n", 'kit.tsx'],
      ['ui/banner.tsx', "import '../styles/banner.css'\n", 'styles/banner.css'],
      ['ui/banner.tsx', "import '@fontsource/noto-serif-kr/400.css'\n", 'fonts.ts'],
      ['strategies/question-strategy.tsx', "import { renderDemoCard } from '../blocks/card.tsx'\n", 'blocks/card.tsx'],
      ['blocks/card.tsx', "import { demoQuestionStrategy } from '../strategies/question-strategy.tsx'\n", 'strategies/question-strategy.tsx'],
      ['blocks/card.schema.ts', "import { renderDemoCard } from './card.tsx'\n", 'blocks/card.tsx'],
      ['blocks/card.schema.ts', "import { DemoBanner } from '../ui/banner.tsx'\n", 'ui/banner.tsx'],
      ['blocks/card.schema.ts', "import { createElement } from 'react'\n", 'react'],
      ['kit.tsx', "import { demoSeriesKit } from './index.ts'\n", 'index.ts'],
      ['kit.tsx', "import './styles/series.css'\n", 'styles/series.css'],
      ['index.ts', "export { DemoBanner } from './ui/banner.tsx'\n", 'ui/banner.tsx'],
      ['index.ts', "import './styles/banner.css'\n", 'styles/banner.css'],
      ['schema.ts', "export { renderDemoCard } from './blocks/card.tsx'\n", 'blocks/card.tsx'],
      ['schema.ts', "export { demoSeriesKit } from './kit.tsx'\n", 'kit.tsx'],
      ['fonts.ts', "import './ui/banner.tsx'\n", 'ui/banner.tsx'],
    ])('rejects %s with %s', (inner, source, word) => {
      const found = checkSeriesLayers(`src/series/demo/${inner}`, source)
      expect(found).toEqual([expect.stringContaining(word)])
      expect(found[0]).toMatch(new RegExp(`^src/series/demo/${inner}: `))
    })

    it('accepts the series that follows the skeleton', () => {
      const core = "import type { EbookCoreKit } from '../../../core/kit/contract.ts'\nimport { BookTable } from '../../../core/primitives/book-table.tsx'\n"
      const files = demoSeries({
        'ui/banner.tsx': `import type { ReactNode } from 'react'\n${core}import { DEMO_TONES } from '../model/tokens.ts'\nimport { DemoMark } from './mark.tsx'\n`,
        'strategies/question-strategy.tsx': "import { DEMO_TONES } from '../model/tokens.ts'\nimport { DemoBanner } from '../ui/banner.tsx'\nimport { shared } from './write-surface-strategy.tsx'\n",
        'model/tokens.ts': "import type { EbookCoreKit } from '../../../core/kit/contract.ts'\nimport { more } from './more.ts'\n",
        'blocks/card.tsx': "import { DEMO_TONES } from '../model/tokens.ts'\nimport { DemoBanner } from '../ui/banner.tsx'\nimport { demoCardSchema } from './card.schema.ts'\n",
        'blocks/card.schema.ts': "import { z } from 'zod'\n\nimport { registerCustomBlockValidator } from '../../../core/schema/index.ts'\nimport { DEMO_TONES } from '../model/tokens.ts'\nimport { shared } from './shared.schema.ts'\n",
        'kit.tsx': "import { demoSeriesCustomBlockRenderers } from './blocks/renderers.ts'\nimport { DEMO_TONES } from './model/tokens.ts'\nimport { demoQuestionStrategy } from './strategies/question-strategy.tsx'\nimport { DemoBanner } from './ui/banner.tsx'\n",
        'fonts.ts': "import '@fontsource/noto-serif-kr/400.css'\nimport './styles/fonts.css'\n",
      })
      expect([...files].flatMap(([inner, source]) => checkSeriesLayers(`src/series/demo/${inner}`, source))).toEqual([])
    })

    it('leaves a file without a place to the layout rule, and another series to the guard of ADR-0011', () => {
      expect(checkSeriesLayers('src/series/demo/banner.tsx', "import { demoSeriesKit } from './kit.tsx'\n")).toEqual([])
      expect(checkSeriesLayers('src/series/demo/ui/banner.tsx', "import { Other } from '../../other/ui/banner.tsx'\n")).toEqual([])
      expect(checkSeriesLayers('src/series/demo/styles/series.css', "@import './banner.css';\n")).toEqual([])
    })
  })

  describe('series-door', () => {
    const DOOR = "import { demoSeriesKit } from '../../../series/demo/index.ts'\nimport './styles/palette.css'\n\nimport { manifest } from './manifest.ts'\n"

    it.each<[string, string, string]>([
      ['index.ts', "import { demoSeriesKit } from '../../../series/demo/kit.tsx'\nimport './styles/palette.css'\n", 'kit.tsx'],
      ['index.ts', "import '../../../series/demo/styles/series.css'\nimport './styles/palette.css'\n", 'styles/series.css'],
      ['index.ts', "import '../../../series/demo/fonts.ts'\n", 'fonts.ts'],
      ['index.ts', "export { DemoBanner } from '../../../series/demo/ui/banner.tsx'\n", 'ui/banner.tsx'],
      ['index.ts', "const kit = await import('../../../series/demo/kit.tsx')\n", 'kit.tsx'],
      ['index.ts', "import '../../../series/demo/schema.ts'\n", 'schema.ts'],
      ['index.ts', "import './styles/palette.css'\nimport { demoSeriesKit } from '../../../series/demo/index.ts'\n", 'before the door'],
      ['manifest.ts', "import '../../../series/demo/blocks/card.schema.ts'\n", 'blocks/card.schema.ts'],
      ['manifest.ts', "import { demoSeriesKit } from '../../../series/demo/index.ts'\n", 'index.ts'],
      ['kit/kit.tsx', "import { DemoBanner } from '../../../../series/demo/ui/banner.tsx'\n", 'ui/banner.tsx'],
    ])('rejects a volume whose %s has %s', (inner, source, word) => {
      const rel = `src/volumes/demo/vol-1/${inner}`
      expect(checkSeriesDoor(rel, source)).toEqual([expect.stringContaining(word)])
      expect(checkSeriesDoor(rel, source)[0]).toMatch(new RegExp(`^${rel}: `))
    })

    it('accepts a volume that goes through the two doors, the door before the palette', () => {
      expect(checkSeriesDoor('src/volumes/demo/vol-1/index.ts', DOOR)).toEqual([])
      expect(checkSeriesDoor('src/volumes/demo/vol-1/manifest.ts', "import { DEMO_CARD_TYPE_ID } from '../../../series/demo/schema.ts'\nimport { CORE } from '../../../core/schema/index.ts'\n")).toEqual([])
      expect(checkSeriesDoor('src/volumes/demo/vol-1/styles/palette.css', '[data-book="demo/vol-1"] { --eb-accent: #123; }\n')).toEqual([])
      expect(checkSeriesDoor('src/series/demo/kit.tsx', "import { DemoBanner } from './ui/banner.tsx'\n")).toEqual([])
    })
  })

  describe('series-door: the registry', () => {
    const REGISTRY = 'src/volumes/registry.ts'
    const CLEAN = "import type { EbookVolumeManifest } from '../core/kit/contract.ts'\nimport { manifest } from './demo/vol-1/manifest.ts'\n\nexport const load = async () => (await import('./demo/vol-1/index.ts')).volume\nexport const manifests: EbookVolumeManifest[] = [manifest]\n"

    it('accepts Core, the manifest of a volume at once and the index.ts of a volume through import()', () => {
      expect(checkRegistryImports(REGISTRY, CLEAN)).toEqual([])
    })

    it('checks registry.ts only', () => {
      expect(checkRegistryImports('src/volumes/demo/vol-1/index.ts', "import '../../series/demo/kit.tsx'\n")).toEqual([])
    })

    it.each<[string, string, RegExp]>([
      ['a file of a series, loaded with every book', "import '../series/demo/kit.tsx'\n", /^src\/volumes\/registry\.ts: imports "\.\.\/series\/demo\/kit\.tsx"; the registry reaches a series only through its volumes/],
      ['the door of a series', "import { demoSeriesKit } from '../series/demo/index.ts'\n", /the registry reaches a series only through its volumes/],
      ['a file of a series through import()', "export const kit = () => import('../series/demo/kit.tsx')\n", /the registry reaches a series only through its volumes/],
      ['the index.ts of a volume at once, which loads its kit with every book', "import './demo/vol-1/index.ts'\n", /^src\/volumes\/registry\.ts: imports "\.\/demo\/vol-1\/index\.ts" at once; the registry loads the manifest\.ts of a volume at once and its index\.ts through import\(\)/],
      ['the palette of a volume', "import './demo/vol-1/styles/palette.css'\n", /at once; the registry loads the manifest\.ts of a volume at once/],
      ['a manifest through import()', "export const late = () => import('./demo/vol-1/manifest.ts')\n", /through import\(\); the registry loads the manifest\.ts of a volume at once and its index\.ts through import\(\)/],
      ['a package', "import { z } from 'zod'\n", /^src\/volumes\/registry\.ts: imports "zod"; the registry imports only Core and the volumes/],
    ])('rejects %s', (_name, extra, message) => {
      expect(checkRegistryImports(REGISTRY, CLEAN + extra)).toEqual([expect.stringMatching(message)])
    })
  })

  describe('series-names', () => {
    it('accepts the series that follows the skeleton, with or without custom blocks, fonts and strategies', () => {
      expect(names()).toEqual([])
      const bare = { 'schema.ts': null, 'fonts.ts': null, 'blocks/card.tsx': null, 'blocks/card.schema.ts': null, 'blocks/renderers.ts': null, 'strategies/question-strategy.tsx': null }
      expect(names({ ...bare, 'index.ts': "import './styles/series.css'\n\nexport { demoSeriesKit } from './kit.tsx'\n" })).toEqual([])
      expect(names({ 'kit.tsx': 'export function createDemoSeriesKit(options: { opener: string }) { return defineEbookKit({ options }) }\n', 'index.ts': demoSeries().get('index.ts')!.replace('demoSeriesKit', 'createDemoSeriesKit') })).toEqual([])
    })

    it.each<[string, Record<string, string | null>, string, string]>([
      ['no kit.tsx', { 'kit.tsx': null }, 'src/series/demo', 'no kit.tsx'],
      ['a kit under another name', { 'kit.tsx': 'export const demoKit = defineEbookKit({})\n' }, 'src/series/demo/kit.tsx', 'demoSeriesKit'],
      ['a kit built outside kit.tsx', { 'ui/banner.tsx': 'export const other = extendEbookKit(base, {})\n' }, 'src/series/demo/ui/banner.tsx', 'extendEbookKit'],
      ['no index.ts', { 'index.ts': null }, 'src/series/demo', 'no index.ts'],
      ['a door that defines something', { 'index.ts': `${demoSeries().get('index.ts')!}export const demoSeriesOptions = { ring: true }\n` }, 'src/series/demo/index.ts', 'defines'],
      ['a door that exports a part', { 'index.ts': `${demoSeries().get('index.ts')!}export { DemoBanner } from './ui/banner.tsx'\n` }, 'src/series/demo/index.ts', 'DemoBanner'],
      ['a door that exports everything of a file', { 'index.ts': `${demoSeries().get('index.ts')!}export * from './kit.tsx'\n` }, 'src/series/demo/index.ts', 'export *'],
      ['a door without the kit', { 'index.ts': "import './fonts.ts'\nimport './styles/series.css'\n\nexport { demoSeriesCustomBlockRenderers } from './blocks/renderers.ts'\n" }, 'src/series/demo/index.ts', 'the kit'],
      ['a door that forgets the fonts', { 'index.ts': demoSeries().get('index.ts')!.replace("import './fonts.ts'\n", '') }, 'src/series/demo/index.ts', './fonts.ts'],
      ['a door that forgets the CSS', { 'index.ts': demoSeries().get('index.ts')!.replace("import './styles/series.css'\n", '') }, 'src/series/demo/index.ts', './styles/series.css'],
      ['styles without series.css', { 'styles/series.css': null }, 'src/series/demo/styles', 'series.css'],
      ['a strategy file not named after a slot', { 'strategies/exam-strategy.tsx': 'export const x = 1\n' }, 'src/series/demo/strategies/exam-strategy.tsx', 'question-strategy'],
      ['a strategy file without the suffix', { 'strategies/question.tsx': 'export const x = 1\n' }, 'src/series/demo/strategies/question.tsx', 'question-strategy'],
      ['a block schema without its renderer', { 'blocks/card.tsx': null }, 'src/series/demo/blocks/card.schema.ts', 'blocks/card.tsx'],
      ['block schemas without schema.ts', { 'schema.ts': null }, 'src/series/demo', 'no schema.ts'],
      ['a schema door that leaves a block out', { 'blocks/note.schema.ts': 'export const x = 1\n', 'blocks/note.tsx': 'export const y = 1\n' }, 'src/series/demo/schema.ts', './blocks/note.schema.ts'],
      ['a schema door that defines something', { 'schema.ts': "import './blocks/card.schema.ts'\n\nexport const EXTRA = 1\n" }, 'src/series/demo/schema.ts', 'defines'],
      ['block schemas without the table of renderers', { 'blocks/renderers.ts': null }, 'src/series/demo', 'blocks/renderers.ts'],
      ['a table of renderers under another name', { 'blocks/renderers.ts': 'export const demoRenderers = {}\n' }, 'src/series/demo/blocks/renderers.ts', 'demoSeriesCustomBlockRenderers'],
      ['a door that leaves the renderers out', { 'index.ts': "import './fonts.ts'\nimport './styles/series.css'\n\nexport { demoSeriesKit } from './kit.tsx'\n" }, 'src/series/demo/index.ts', 'demoSeriesCustomBlockRenderers'],
    ])('rejects %s', (_label, extra, path, word) => {
      const found = names(extra)
      expect(found).toEqual([expect.stringContaining(word)])
      expect(found[0]).toMatch(new RegExp(`^${path}: `))
    })

    it('rejects the doors of custom blocks in a series that has none', () => {
      const noBlocks = { 'blocks/card.tsx': null, 'blocks/card.schema.ts': null, 'index.ts': "import './fonts.ts'\nimport './styles/series.css'\n\nexport { demoSeriesKit } from './kit.tsx'\n" }
      expect(names({ ...noBlocks, 'blocks/renderers.ts': null })).toEqual([expect.stringMatching(/^src\/series\/demo\/schema\.ts: .*no block schema/)])
      expect(names({ ...noBlocks, 'schema.ts': null })).toEqual([expect.stringMatching(/^src\/series\/demo\/blocks\/renderers\.ts: .*no block schema/)])
    })
  })
})
