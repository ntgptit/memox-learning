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
import { createSplitAsidePageLayout, stackedPageLayout } from '../src/core/strategies/page-layout.tsx'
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
