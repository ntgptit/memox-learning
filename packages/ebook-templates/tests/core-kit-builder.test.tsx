import { describe, expect, it } from 'vitest'

import { defineEbookKit, extendEbookKit } from '../src/core/kit/builder.ts'
import { fallbackReadingCoreKit } from '../src/core/kit/reading/index.tsx'
import { CHAPTER_ACCENTS, ebookChapterDocumentSchema } from '../src/core/schema/index.ts'
import type { EbookStrategies } from '../src/core/strategies/contracts.ts'
import { lockOnCheckBehavior } from '../src/core/strategies/exercise-behavior.ts'

function fakeStrategies(tag: string): EbookStrategies {
  return {
    pageLayout: { id: `layout-${tag}`, Render: ({ blocks, renderBlock }) => <>{blocks.map(renderBlock)}</> },
    chart: { id: `chart-${tag}`, style: 'screen', Render: () => null },
    question: {
      id: `question-${tag}`,
      BlockPrompt: () => null,
      ItemFrame: ({ children }) => <div>{children}</div>,
      ChoiceList: ({ children }) => <div>{children}</div>,
      ChoiceOption: () => null,
      VisualOptionGrid: ({ children }) => <div>{children}</div>,
      VisualOptionCard: () => null,
    },
    exerciseBehavior: { ...lockOnCheckBehavior, id: `behavior-${tag}` },
    writeSurface: {
      id: `write-${tag}`,
      countChars: (text) => text.length,
      Container: ({ children }) => <div>{children}</div>,
      Input: () => null,
    },
    audioTrigger: { id: `audio-${tag}`, Render: () => null },
  }
}

describe('Core kit functional builder & quaternary accent (TEST-02)', () => {
  it('freezes the constructed kit and each section without mutating input', () => {
    const strategies = fakeStrategies('base')
    const kit = defineEbookKit({ coreKit: fallbackReadingCoreKit, strategies })
    expect(Object.isFrozen(kit)).toBe(true)
    expect(Object.isFrozen(kit.coreKit)).toBe(true)
    expect(Object.isFrozen(kit.strategies)).toBe(true)
    expect(kit.strategies.pageLayout.id).toBe('layout-base')
  })

  it('extends a base kit with partial overrides while keeping base immutable', () => {
    const base = defineEbookKit({ coreKit: fallbackReadingCoreKit, strategies: fakeStrategies('base') })
    const customLayout = fakeStrategies('custom').pageLayout
    const extended = extendEbookKit(base, { strategies: { pageLayout: customLayout } })
    expect(Object.isFrozen(extended)).toBe(true)
    expect(extended.strategies.pageLayout.id).toBe('layout-custom')
    expect(extended.strategies.chart.id).toBe('chart-base')
    expect(base.strategies.pageLayout.id).toBe('layout-base')
  })

  it('supports quaternary chapter accent in schema for 4-level books (TR-G11)', () => {
    expect(CHAPTER_ACCENTS).toContain('quaternary')
    const parsed = ebookChapterDocumentSchema.safeParse({
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      chapterAccent: 'quaternary',
      direction: 'ltr',
      pages: [{ pageId: 'p-1', pageOrder: 1, pageLabel: '240', side: 'left', pageKind: 'chapter-opener', blocks: [] }],
    })
    expect(parsed.success).toBe(true)
  })
})
