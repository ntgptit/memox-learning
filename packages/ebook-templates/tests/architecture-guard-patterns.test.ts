import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { defineEbookKit, extendEbookKit, isBuiltEbookKit } from '../src/core/kit/builder.ts'
import type { EbookTemplateKit } from '../src/core/kit/contract.ts'
import { fallbackReadingKit } from '../src/core/kit/reading/index.tsx'
import { listRegisteredVolumes, loadVolumeDefinition } from '../src/volumes/registry.ts'
import { checkCoreStrategySource, checkGradeMinting, checkKitCasts, checkVolumeKit, gradeStatusesOf } from './architecture-guard-patterns.ts'

const repoRoot = resolve(import.meta.dirname, '../../..')

/** ADR-0016: what keeps the four patterns of ADR-0011 from being walked around. Each rule on samples; the whole tree is judged by the guard command. */
describe('Builder: a kit is what defineEbookKit returned', () => {
  it('does not type-check a kit written out by hand, and knows a copy from the kit the builder made', () => {
    // @ts-expect-error a kit written out by hand lacks the mark that only defineEbookKit grants
    const byHand: EbookTemplateKit = { coreKit: fallbackReadingKit.coreKit, strategies: fallbackReadingKit.strategies }
    const copy: EbookTemplateKit = { ...fallbackReadingKit }
    expect(isBuiltEbookKit(byHand)).toBe(false)
    expect(isBuiltEbookKit(copy)).toBe(false)
    expect(isBuiltEbookKit(Object.freeze({ ...fallbackReadingKit }))).toBe(false)
    expect(isBuiltEbookKit(null)).toBe(false)
    expect(isBuiltEbookKit(fallbackReadingKit)).toBe(true)
    expect(isBuiltEbookKit(defineEbookKit({ coreKit: fallbackReadingKit.coreKit, strategies: fallbackReadingKit.strategies }))).toBe(true)
    expect(isBuiltEbookKit(extendEbookKit(fallbackReadingKit, {}))).toBe(true)
    expect(Object.getOwnPropertySymbols(fallbackReadingKit)).toEqual([])
  })

  it('finds every registered volume, and the fallback kit, holding a kit the builder made', async () => {
    const notBuilt: string[] = []
    for (const manifest of listRegisteredVolumes()) {
      const volume = await loadVolumeDefinition(manifest.templateKey)
      if (!isBuiltEbookKit(volume?.kit)) notBuilt.push(manifest.templateKey)
    }
    expect(notBuilt).toEqual([])
    expect(listRegisteredVolumes().length).toBeGreaterThan(0)
  })

  it('kit-built-by-builder: nothing outside the builder casts a value into a kit or into a volume', () => {
    const check = (source: string, rel = 'src/series/demo/kit.ts') => checkKitCasts(repoRoot, rel, `${source}\n`)
    expect(check('export const demoSeriesKit = { coreKit, strategies } as EbookTemplateKit')).toEqual(['src/series/demo/kit.ts:1: casts to EbookTemplateKit; a kit is built by defineEbookKit or extendEbookKit (core/kit/builder.ts)'])
    expect(check('export const demoSeriesKit = { coreKit, strategies } as unknown as EbookTemplateKit')).toHaveLength(1)
    expect(check('export const demoSeriesKit = <EbookTemplateKit>{ coreKit, strategies }')).toHaveLength(1)
    expect(check('export const volume = { ...manifest, kit: { coreKit, strategies } } as EbookVolumeDefinition', 'src/volumes/demo/v1/index.ts')).toHaveLength(1)
    expect(check('export const kits = [a, b] as readonly EbookTemplateKit[]')).toHaveLength(1)
    expect(check('export const demoSeriesKit: EbookTemplateKit = defineEbookKit({ coreKit, strategies })')).toEqual([])
    expect(check('export const volume = { ...manifest, kit: demoSeriesKit } satisfies EbookVolumeDefinition')).toEqual([])
    expect(check('export const name = value as string')).toEqual([])
    expect(check('const kit = Object.freeze({ coreKit, strategies }) as EbookTemplateKit', 'src/core/kit/builder.ts')).toEqual([])
  })
})

describe('Abstract Factory: a volume takes the kit of its series as it is', () => {
  const VOLUME = 'src/volumes/demo/v1/index.ts'
  const DOOR = "import { createDemoSeriesKit, demoSeriesKit } from '../../../series/demo/index.ts'\nimport { manifest } from './manifest.ts'\n"
  const check = (body: string, rel = VOLUME, imports = DOOR) => checkVolumeKit(repoRoot, rel, `${imports}${body}\n`)

  it('volume-kit-from-door: accepts the kit of the door, and a call of the factory of the door', () => {
    expect(check('export const volume = { ...manifest, kit: demoSeriesKit }')).toEqual([])
    expect(check("export const volume = { ...manifest, kit: createDemoSeriesKit({ opener: 'ring' }) }")).toEqual([])
    expect(check('export const manifest = { templateKey: "demo/v1" }', 'src/volumes/demo/v1/manifest.ts')).toEqual([])
    expect(check('export const demoSeriesKit = defineEbookKit({})', 'src/series/demo/kit.tsx')).toEqual([])
  })

  it('volume-kit-from-door: refuses a kit put together in the volume, whatever the way', () => {
    expect(check('export const volume = { ...manifest, kit: { ...demoSeriesKit, strategies: { ...demoSeriesKit.strategies, question: mine } } }').join('\n')).toContain('takes its kit from the door of its series as it is')
    expect(check('const mine = { ...demoSeriesKit }\nexport const volume = { ...manifest, kit: mine }').join('\n')).toContain('spreads demoSeriesKit')
    expect(check('const kit = demoSeriesKit\nexport const volume = { ...manifest, kit }')).toHaveLength(1)
    expect(check('export const volume = { ...manifest, kit: demoSeriesKit.strategies }')).toHaveLength(1)
    expect(check('export const volume = { ...manifest, kit: extendEbookKit(demoSeriesKit, {}) }')).toHaveLength(1)
    expect(check('export const volume = { ...manifest, kit: demoSeriesKit }', VOLUME, "import { demoSeriesKit } from '../../../series/demo/kit.tsx'\n")).toHaveLength(1)
    expect(check('export const volume = { ...manifest, kit: demoSeriesKit }', VOLUME, "import { demoSeriesKit } from './kit/kit.tsx'\n")).toHaveLength(1)
    expect(check('export const volume = { ...manifest, kit: demoSeriesKit }', VOLUME, "import { demoSeriesKit } from '../../../series/other/index.ts'\n")).toHaveLength(1)
    expect(check('export const volume = { ...manifest }')).toEqual([`${VOLUME}: names no kit; a volume takes it from the door of its series (kit: <stem>SeriesKit)`])
  })
})

describe('Strategy: Core reaches a strategy through the kit', () => {
  const BLOCK = 'src/core/blocks/a.tsx'
  const check = (source: string, rel = BLOCK) => checkCoreStrategySource(repoRoot, rel, `${source}\n`)

  it('core-strategy-from-kit: outside core/kit and core/strategies, Core imports only types from core/strategies', () => {
    expect(check("import { screenChartStrategy } from '../strategies/chart-screen.tsx'")).toEqual([
      `${BLOCK}:1: takes screenChartStrategy from "../strategies/chart-screen.tsx"; outside core/kit and core/strategies, Core reaches a strategy through the kit (useKit().strategies) and imports only types from core/strategies`,
    ])
    expect(check("export { screenChartStrategy } from '../strategies/chart-screen.tsx'")).toHaveLength(1)
    expect(check("export * from '../strategies/chart-screen.tsx'")).toHaveLength(1)
    expect(check("import * as charts from '../strategies/chart-screen.tsx'")).toHaveLength(1)
    expect(check("import '../strategies/chart-screen.tsx'")).toHaveLength(1)
    expect(check("export const lazy = () => import('../strategies/chart-screen.tsx')")).toHaveLength(1)
    expect(check("import { type ChartPayload, screenChartStrategy } from '../strategies/chart-screen.tsx'").join('\n')).toContain('takes screenChartStrategy from')
    expect(check("import { screenChartStrategy } from '../../strategies/chart-screen.tsx'", 'src/core/blocks/charts/a.tsx')).toHaveLength(1)
  })

  it('core-strategy-from-kit: the door of the package re-exports the strategies, so Core does not take them back from it', () => {
    expect(check("import { lockOnCheckBehavior } from '../renderer/index.ts'")).toEqual([
      `${BLOCK}:1: takes lockOnCheckBehavior from "../renderer/index.ts"; outside core/kit and core/strategies, Core reaches a strategy through the kit (useKit().strategies) and imports only types from core/strategies`,
    ])
    expect(check("export * from './index.ts'", 'src/core/renderer/ebook-chapter-renderer.tsx')).toHaveLength(1)
    expect(check("import type { ChartPayload } from '../renderer/index.ts'")).toEqual([])
    expect(check("import { EbookChapterRenderer } from './ebook-chapter-renderer.tsx'", 'src/core/renderer/index.ts')).toEqual([])
    expect(check("import { helper } from './index.ts'", 'src/core/blocks/b.tsx')).toEqual([])
  })

  it('core-strategy-from-kit: a folder named without its index file is the same import', () => {
    expect(check("import { lockOnCheckBehavior } from '../renderer'")).toHaveLength(1)
    expect(check("import { lockOnCheckBehavior } from '../renderer/'")).toHaveLength(1)
    expect(check("import { lockOnCheckBehavior } from '../renderer/index'")).toHaveLength(1)
    expect(check("export * from '.'", 'src/core/renderer/ebook-chapter-renderer.tsx')).toHaveLength(1)
    expect(check("import { screenChartStrategy } from '../strategies'")).toHaveLength(1)
    expect(check("import { BookPage } from '../primitives'")).toEqual([])
    expect(check("import { useKit } from '../kit'")).toEqual([])
  })

  it('core-strategy-from-kit: lets types through, and leaves the kit, the strategies, the door of the package and the books alone', () => {
    expect(check("import type { ChartPayload } from '../strategies/contracts.ts'")).toEqual([])
    expect(check("import { type ChartPayload, type ChartPreparedData } from '../strategies/contracts.ts'")).toEqual([])
    expect(check("export type { ChartPayload } from '../strategies/contracts.ts'")).toEqual([])
    expect(check("import { useKit } from '../kit/context.tsx'\nexport const useChart = () => useKit().strategies.chart")).toEqual([])
    expect(check("import { screenChartStrategy } from '../../strategies/chart-screen.tsx'", 'src/core/kit/reading/index.tsx')).toEqual([])
    expect(check("import { screenChartStrategy } from './chart-screen.tsx'", 'src/core/strategies/defaults.tsx')).toEqual([])
    expect(check("export { lockOnCheckBehavior } from '../strategies/exercise-behavior.ts'", 'src/core/renderer/index.ts')).toEqual([])
    expect(check("import { screenChartStrategy } from '../../core/strategies/chart-screen.tsx'", 'src/series/demo/kit.tsx')).toEqual([])
  })
})

describe('Chain of Responsibility: only the grading chain says what an answer is worth', () => {
  const UI = 'src/series/demo/ui/quiz.tsx'
  const STATUSES = gradeStatusesOf("export type EbookItemGradeStatus = 'correct' | 'incorrect' | 'unanswered' | 'draft' | 'unavailable_media'\n")
  const check = (source: string, rel = UI) => checkGradeMinting(repoRoot, rel, `${source}\n`, STATUSES)

  it('reads the statuses from the type of grading.ts', () => {
    expect(STATUSES).toEqual(['correct', 'incorrect', 'unanswered', 'draft', 'unavailable_media'])
    expect(gradeStatusesOf('export const nothing = 1\n')).toEqual([])
  })

  it('grade-only-in-grading: refuses a grade result made outside core/schema/grading.ts', () => {
    expect(check("export const grade = (itemId: string, given: string, expected: string) => ({ itemId, status: given === expected ? 'correct' : 'incorrect' })")).toEqual([
      `${UI}:1: builds a grade result ({ itemId, status }); only core/schema/grading.ts grades an answer (evaluateGradeGuardChain)`,
    ])
    expect(check("const status = ok ? 'correct' : 'incorrect'\nresults.push({ itemId, status })")).toHaveLength(1)
    expect(check("export const passed = { status: 'correct' as const }")).toEqual([`${UI}:1: sets status to the grade "correct"; only core/schema/grading.ts grades an answer (evaluateGradeGuardChain)`])
    expect(check("export const failed = { ...result, status: wrong ? 'incorrect' : result.status }")).toHaveLength(1)
    expect(check("export const grade = (itemId: string) => ({ itemId, status: 'correct' })", 'src/core/blocks/exercise-choice.tsx')).toHaveLength(1)
  })

  it('grade-only-in-grading: a key is a key however it is written', () => {
    expect(check("export const a = (itemId: string, value: Status) => ({ itemId, ['status']: value })")).toHaveLength(1)
    expect(check("export const b = (id: string, value: Status) => ({ 'itemId': id, \"status\": value })")).toHaveLength(1)
    expect(check("export const c = (itemId: string, ok: boolean) => ({ itemId, get status() { return ok ? 'correct' : 'incorrect' } })")).toHaveLength(1)
    expect(check("export const d = { ['status']: 'incorrect' as const }")).toEqual([`${UI}:1: sets status to the grade "incorrect"; only core/schema/grading.ts grades an answer (evaluateGradeGuardChain)`])
    expect(check('export const e = (itemId: string, key: string, value: string) => ({ itemId, [key]: value })')).toEqual([])
  })

  it('grade-only-in-grading: lets a status be read, shown and compared, and leaves grading.ts alone', () => {
    expect(check("if (item.status === 'correct') done()")).toEqual([])
    expect(check("export const Badge = () => <BookGradeBadge status={score === total ? 'correct' : 'draft'} />")).toEqual([])
    expect(check("export const cell = { kind: st === 'correct' ? 'correct' : 'user' }")).toEqual([])
    expect(check("export const chapter = { status: 'draft' }\nexport const page = { status: 'published' }")).toEqual([])
    expect(check('export const pick = ({ itemId, status }: EbookItemGradeResult) => status')).toEqual([])
    expect(check("items.push({ itemId, status: 'correct' })", 'src/core/schema/grading.ts')).toEqual([])
  })
})
