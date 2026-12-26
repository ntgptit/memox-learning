import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { defineEbookKit } from '../src/core/kit/builder.ts'
import { fallbackReadingCoreKit } from '../src/core/kit/reading/index.tsx'
import {
  EbookChapterRenderer,
  useAsideContinuation,
  type EbookRuntimeHost,
  type EbookVolumeDefinition,
} from '../src/core/renderer/index.ts'
import type { EbookChapterDocument } from '../src/core/schema/index.ts'
import { printChartStrategy } from '../src/core/strategies/chart-print.tsx'
import { screenChartStrategy } from '../src/core/strategies/chart-screen.tsx'
import { lockOnCheckBehavior } from '../src/core/strategies/exercise-behavior.ts'
import { createSplitAsidePageLayout, stackedPageLayout, type DerivedFrame } from '../src/core/strategies/page-layout.tsx'
import type { EbookStrategies } from '../src/core/strategies/contracts.ts'

afterEach(cleanup)

function makeHost(): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-s', chapterId: 'ch-s', revisionId: 'rev-s' },
    t: (key) => key,
    controls: { Button: () => null, Input: () => null, Textarea: () => null },
    resolveMediaUrl: () => null,
    answers: {},
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation: true,
    translations: { 'block:h-1': 'Vi title', 'block:h-2': 'Vi section' },
  }
}

function makeDummyStrategies(overrides: Partial<EbookStrategies>): EbookStrategies {
  return {
    pageLayout: stackedPageLayout,
    chart: screenChartStrategy,
    question: {
      id: 'dummy-q',
      BlockPrompt: () => null,
      ItemFrame: ({ children }) => <div>{children}</div>,
      ChoiceList: ({ children }) => <div>{children}</div>,
      ChoiceOption: () => null,
      VisualOptionGrid: ({ children }) => <div>{children}</div>,
      VisualOptionCard: () => null,
    },
    exerciseBehavior: lockOnCheckBehavior,
    writeSurface: {
      id: 'dummy-w',
      countChars: (text) => text.length,
      Container: ({ children }) => <div>{children}</div>,
      Input: () => null,
    },
    audioTrigger: { id: 'dummy-a', Render: () => null },
    ...overrides,
  }
}

function makeVolume(strategies: Partial<EbookStrategies>): EbookVolumeDefinition {
  const probeKit = defineEbookKit({
    coreKit: {
      ...fallbackReadingCoreKit,
      PageFrame: ({ pageLabel, pageIndex, pageCount, children }) => (
        <section data-page-index={pageIndex} data-page-count={pageCount} data-label={pageLabel}>
          {children}
        </section>
      ),
      ChapterHeader: ({ title, subtitle, translation }) => (
        <header data-ch-title={title} data-ch-subtitle={subtitle ?? ''} data-ch-translation={translation ?? ''} />
      ),
      SectionHeading: ({ title, subtitle, translation }) => (
        <div data-sec-title={title} data-sec-subtitle={subtitle ?? ''} data-sec-translation={translation ?? ''} />
      ),
      NoteCallout: ({ title, children }) => {
        const aside = useAsideContinuation()
        return (
          <aside data-in-aside={String(aside.inAsideColumn)} data-aside-cont={String(aside.isContinuation)}>
            {title && !aside.isContinuation ? <span data-pill="">{title}</span> : null}
            {children}
          </aside>
        )
      },
    },
    strategies: makeDummyStrategies(strategies),
  })
  return {
    templateKey: 'test/strategy-probe',
    templateVersion: 1,
    kitVersion: 1,
    supportedSchemaVersions: [1],
    supportedBlockKinds: ['section-heading', 'page-note', 'chart', 'example-box'],
    modes: ['crafted', 'reading'],
    kit: probeKit,
  }
}

const SAMPLE_DOC: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'test/strategy-probe',
  direction: 'ltr',
  pages: [
    {
      pageId: 'p-1',
      pageOrder: 1,
      pageLabel: '127',
      side: 'right',
      pageKind: 'exercise-page',
      blocks: [
        { blockId: 'h-1', kind: 'section-heading', payload: { level: 1, title: '그래프', subtitle: 'Print Sub' } },
        { blockId: 'h-2', kind: 'section-heading', payload: { level: 2, title: '읽기 10번 | 기출문제' } },
        { blockId: 'q-1', kind: 'example-box', payload: { label: 'Q1', lines: [{ lineId: 'l1', text: 'One' }] } },
        { blockId: 'a-1', kind: 'page-note', region: 'right-col', payload: { tone: 'info', title: '해설', body: 'Ans 1' } },
        { blockId: 'q-2', kind: 'example-box', payload: { label: 'Q2', lines: [{ lineId: 'l2', text: 'Two' }] } },
        { blockId: 'a-2', kind: 'page-note', region: 'right-col', payload: { tone: 'info', title: '해설', body: 'Ans 2' } },
        { blockId: 'tail', kind: 'example-box', payload: { label: 'Tail', lines: [{ lineId: 'l3', text: 'Full width' }] } },
        {
          blockId: 'ch-1',
          kind: 'chart',
          fallbackText: 'Chart',
          payload: {
            chartType: 'bar',
            title: '비율',
            unit: '%',
            categories: [{ categoryId: 'c1', label: 'A' }, { categoryId: 'c2', label: 'B' }],
            series: [{ seriesId: 's1', label: 'TV', values: [30, 70] }],
          },
        },
      ],
    },
  ],
}

describe('PageLayoutStrategy & ChartRenderStrategy (TEST-04a/b)', () => {
  it('passes pageIndex/pageCount to PageFrame and separates subtitle from translation on headings', () => {
    const { container } = render(
      <EbookChapterRenderer document={SAMPLE_DOC} host={makeHost()} volume={makeVolume({ pageLayout: stackedPageLayout })} mode="crafted" />,
    )
    const frame = container.querySelector('section[data-label="127"]')
    expect(frame?.getAttribute('data-page-index')).toBe('0')
    expect(frame?.getAttribute('data-page-count')).toBe('1')
    const ch = container.querySelector('[data-ch-title="그래프"]')
    expect(ch?.getAttribute('data-ch-subtitle')).toBe('Print Sub')
    expect(ch?.getAttribute('data-ch-translation')).toBe('Vi title')
    const sec = container.querySelector('[data-sec-title="읽기 10번 | 기출문제"]')
    expect(sec?.getAttribute('data-sec-subtitle')).toBe('')
    expect(sec?.getAttribute('data-sec-translation')).toBe('Vi section')
  })

  it('pairs rows in splitAsidePageLayout, marks second consecutive aside as continuation, and returns trailing block to full width', () => {
    const split = createSplitAsidePageLayout()
    const { container } = render(
      <EbookChapterRenderer document={SAMPLE_DOC} host={makeHost()} volume={makeVolume({ pageLayout: split })} mode="crafted" />,
    )
    const rows = [...container.querySelectorAll('[data-region-row]')]
    expect(rows).toHaveLength(2)
    expect(rows[0]?.querySelector('[data-block="a-1"] aside')?.getAttribute('data-aside-cont')).toBe('false')
    expect(rows[0]?.querySelector('[data-block="a-1"] [data-pill]')).not.toBeNull()
    expect(rows[1]?.querySelector('[data-block="a-2"] aside')?.getAttribute('data-aside-cont')).toBe('true')
    expect(rows[1]?.querySelector('[data-block="a-2"] [data-pill]')).toBeNull()
    const tail = container.querySelector('[data-block="tail"]')
    expect(tail?.closest('[data-region-row]')).toBeNull()
  })

  it('switches chart rendering purely via ChartRenderStrategy without chartStyle flag', () => {
    const screenView = render(
      <EbookChapterRenderer document={SAMPLE_DOC} host={makeHost()} volume={makeVolume({ chart: screenChartStrategy })} mode="crafted" />,
    )
    expect(screenView.container.querySelector('figure[data-chart="ch-1"]')?.getAttribute('data-chart-style')).toBeNull()
    expect(screenView.container.querySelector('figure[data-chart="ch-1"] [data-chart-unit]')).toBeNull()
    screenView.unmount()

    const printView = render(
      <EbookChapterRenderer document={SAMPLE_DOC} host={makeHost()} volume={makeVolume({ chart: printChartStrategy })} mode="crafted" />,
    )
    expect(printView.container.querySelector('figure[data-chart="ch-1"]')?.getAttribute('data-chart-style')).toBe('print')
    expect(printView.container.querySelector('figure[data-chart="ch-1"] [data-chart-unit]')?.textContent).toBe('(%)')
  })
})

function docOf(blocks: EbookChapterDocument['pages'][number]['blocks']): EbookChapterDocument {
  return { ...SAMPLE_DOC, pages: [{ ...SAMPLE_DOC.pages[0]!, blocks }] }
}

function renderSplit(document: EbookChapterDocument, options?: Parameters<typeof createSplitAsidePageLayout>[0]) {
  return render(
    <EbookChapterRenderer document={document} host={makeHost()} volume={makeVolume({ pageLayout: createSplitAsidePageLayout(options) })} mode="crafted" />,
  ).container
}

const RAIL_NAMES = { rail: 'bk-rail', railStart: 'bk-rail-start', railTitle: 'bk-rail-title' }

const FRAME_BLOCKS: EbookChapterDocument['pages'][number]['blocks'] = [
  { blockId: 't-1', kind: 'page-note', payload: { tone: 'tip', body: 'Tip' } },
  { blockId: 'e-1', kind: 'example-box', payload: { label: 'E1', lines: [{ lineId: 'l1', text: 'One' }] } },
  { blockId: 'e-2', kind: 'example-box', payload: { label: 'E2', lines: [{ lineId: 'l2', text: 'Two' }] } },
]

const firstTwo = (): DerivedFrame[] => [{ start: 0, length: 2 }]
const probeFrame = ({ blocks, children }: { blocks: readonly { blockId: string }[]; children: React.ReactNode }) => (
  <section data-probe-frame={blocks.map((block) => block.blockId).join(',')}>{children}</section>
)

describe('split aside layout: what the book supplies', () => {
  it('gives the cap of the aside to a heading only when the book says that heading takes it', () => {
    expect(renderSplit(SAMPLE_DOC).querySelector('[data-region-header-cap]')).toBeNull()
    cleanup()

    const container = renderSplit(SAMPLE_DOC, { headingTakesAsideCap: (block) => block.blockId === 'h-2', classNames: RAIL_NAMES })
    const cap = container.querySelector('[data-region-header-cap="true"]')
    expect(cap?.querySelector('[data-block="h-2"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-region-header-cap]')).toHaveLength(1)
    const rail = cap?.querySelector('[data-region-aside] > [aria-hidden="true"]')
    expect(rail?.className.split(' ').slice(0, 2)).toEqual(['bk-rail', 'bk-rail-start'])
    expect(cap?.querySelector('.bk-rail-title')?.textContent).toBe('해설')
    expect(container.querySelector('[data-block="a-1"] aside')?.getAttribute('data-aside-cont')).toBe('true')
  })

  it('draws the rail of the cap with no name of its own when the book gives none', () => {
    const container = renderSplit(SAMPLE_DOC, { headingTakesAsideCap: (block) => block.blockId === 'h-2' })
    const rail = container.querySelector('[data-region-header-cap="true"] [data-region-aside] > [aria-hidden="true"]')
    expect(rail?.className).toBe('relative flex-1 border-l sm:rounded-tl-[20px] sm:border-t sm:pl-6')
    expect(rail?.firstElementChild?.className.startsWith('inline-block ')).toBe(true)
  })

  it('hands the blocks of a derived frame to the frame the book draws', () => {
    const container = renderSplit(docOf(FRAME_BLOCKS), { deriveFrames: firstTwo, renderFrame: probeFrame })
    const frame = container.querySelector('[data-probe-frame]')
    expect(frame?.getAttribute('data-probe-frame')).toBe('t-1,e-1')
    expect([...(frame?.querySelectorAll('[data-block]') ?? [])].map((el) => el.getAttribute('data-block'))).toEqual(['t-1', 'e-1'])
    expect(container.querySelector('[data-block="e-2"]')?.closest('[data-probe-frame]')).toBeNull()
  })

  it('groups a derived frame in a plain stack when the book draws no frame', () => {
    const container = renderSplit(docOf(FRAME_BLOCKS), { deriveFrames: firstTwo })
    const group = container.querySelector('[data-block="t-1"]')?.parentElement
    expect(group?.className).toBe('flex flex-col gap-4')
    expect(group?.querySelector('[data-block="e-1"]')).not.toBeNull()
    expect(group?.querySelector('[data-block="e-2"]')).toBeNull()
    expect(group?.getAttributeNames().sort()).toEqual(['class'])
  })

  it('draws a derived frame that has an aside as a row, without the frame', () => {
    const blocks = [
      ...FRAME_BLOCKS.slice(0, 2),
      { blockId: 'a-1', kind: 'page-note' as const, region: 'right-col' as const, payload: { tone: 'info' as const, title: '해설', body: 'Ans' } },
    ]
    const container = renderSplit(docOf(blocks), { deriveFrames: firstTwo, renderFrame: probeFrame })
    expect(container.querySelector('[data-probe-frame]')).toBeNull()
    const row = container.querySelector('[data-region-row]')
    expect(['t-1', 'e-1', 'a-1'].every((id) => row?.querySelector(`[data-block="${id}"]`) !== null)).toBe(true)
  })

  it('ignores a derived frame that is too short, out of range or inside another, and draws each block once', () => {
    const container = renderSplit(docOf(FRAME_BLOCKS), {
      deriveFrames: () => [{ start: 2, length: 1 }, { start: 9, length: 2 }, { start: 0, length: 2 }, { start: 1, length: 2 }, { start: 2, length: 5 }],
      renderFrame: probeFrame,
    })
    expect([...container.querySelectorAll('[data-probe-frame]')].map((el) => el.getAttribute('data-probe-frame'))).toEqual(['t-1,e-1'])
    expect([...container.querySelectorAll('[data-block]')].map((el) => el.getAttribute('data-block'))).toEqual(['t-1', 'e-1', 'e-2'])
  })

  it('names the rail beside a passage that the next note continues, and the row and its bridge', () => {
    const blocks = [
      { blockId: 'q-1', kind: 'example-box' as const, payload: { label: 'Q1', lines: [{ lineId: 'l1', text: 'One' }] } },
      { blockId: 'a-1', kind: 'page-note' as const, region: 'right-col' as const, payload: { tone: 'info' as const, title: '해설', body: 'Ans 1' } },
      { blockId: 'q-2', kind: 'example-box' as const, payload: { label: 'Q2', lines: [{ lineId: 'l2', text: 'Two' }] } },
      { blockId: 'q-3', kind: 'example-box' as const, payload: { label: 'Q3', lines: [{ lineId: 'l3', text: 'Three' }] } },
      { blockId: 'a-3', kind: 'page-note' as const, region: 'right-col' as const, payload: { tone: 'info' as const, body: 'Ans 3', continuation: true } },
    ]
    const container = renderSplit(docOf(blocks), { classNames: { ...RAIL_NAMES, grid: 'bk-grid', asideBridge: 'bk-bridge' } })
    const rows = [...container.querySelectorAll('[data-region-row]')]
    expect(rows.map((row) => row.className)).toEqual(['bk-grid', 'bk-grid', 'bk-grid'])
    const passageRail = rows[1]?.querySelector('[data-aside-frame="continuation"]')
    expect(passageRail?.className.endsWith(' bk-bridge')).toBe(true)
    expect(passageRail?.firstElementChild?.className).toBe('bk-rail flex-1 border-l sm:pl-6')
    expect(container.innerHTML).not.toContain('bk-rail-start')
  })
})

