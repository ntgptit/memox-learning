import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { axisScale } from '../src/core/blocks/chart-geometry.ts'
import { pieLayout } from '../src/core/blocks/chart-pie.tsx'
import { verticalChartLayout, wrapCategoryLabel } from '../src/core/blocks/chart-vertical-layout.ts'
import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import { ebookChapterDocumentSchema, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

function makeHost(): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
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
    showTranslation: false,
    translations: {},
  }
}

const barChart = (axis?: { min: number; max: number; step: number }) => ({
  chartType: 'bar' as const,
  title: '세대별 매체 이용 현황',
  unit: '%',
  ...(axis ? { axis } : {}),
  categories: [
    { categoryId: 'c1', label: '20대' },
    { categoryId: 'c2', label: '40대' },
  ],
  series: [{ seriesId: 's1', label: 'TV', values: [47, 60] }],
})

const choiceOptions = (prefix: string) =>
  ['①', '②', '③', '④'].map((label, idx) => ({ optionId: `${prefix}-o${String(idx + 1)}`, label: `${label} 보기` }))

function printDocument(): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'topik/topik-2-recipe',
    direction: 'ltr',
    runningFooter: { left: '3급 목표', right: 'Chapter 7 • 그래프' },
    pages: [
      {
        pageId: 'p-127',
        pageOrder: 1,
        pageLabel: '127',
        side: 'right',
        pageKind: 'exercise-page',
        blocks: [
          { blockId: 'c-bar', kind: 'chart', fallbackText: '세대별 매체 이용 현황', payload: barChart({ min: 0, max: 100, step: 20 }) },
          {
            blockId: 'k-1',
            kind: 'exercise-choice',
            exerciseVersion: 1,
            payload: {
              prompt: '도표의 내용과 같은 것을 고르십시오.',
              items: [{ itemId: 'k-1-i1', sourceLabel: '2', materialBlockIds: ['c-bar'], options: choiceOptions('k-1-i1'), correctOptionIds: ['k-1-i1-o3'] }],
            },
          },
          { blockId: 'n-1', kind: 'page-note', region: 'right-col', payload: { tone: 'info', title: '해설', body: '정답은 ③번' } },
          {
            blockId: 'x-1',
            kind: 'example-box',
            payload: {
              label: '〈그래프〉',
              lines: [
                { lineId: 'x-1-l1', text: '★ 읽지 말고 확인합시다.', role: 'callout' },
                { lineId: 'x-1-l2', text: '① 비교　② 비교', role: 'caption' },
              ],
            },
          },
        ],
      },
      {
        pageId: 'p-130',
        pageOrder: 2,
        pageLabel: '130',
        side: 'left',
        pageKind: 'exercise-page',
        blocks: [
          {
            blockId: 'k-3',
            kind: 'exercise-choice',
            exerciseVersion: 1,
            payload: { items: [{ itemId: 'k-3-i1', sourceLabel: '3', continuedFrom: '129', options: choiceOptions('k-3-i1'), correctOptionIds: ['k-3-i1-o2'] }] },
          },
          {
            blockId: 'w-53',
            kind: 'exercise-write',
            exerciseVersion: 1,
            payload: {
              surface: 'notebook',
              items: [{ itemId: 'w-53-i1', sourceLabel: '53', prompt: '다음을 참고하여 글을 쓰시오.', materialBlockIds: ['t-53'], minChars: 200, maxChars: 300 }],
            },
          },
          {
            blockId: 't-53',
            kind: 'cue-table',
            payload: {
              headers: ['정리 표현', '구분', '표현'],
              headerHidden: true,
              rows: [
                { lineId: 't-53-r1', group: 'summary', cells: ['정리 표현', '원인', '이러한 원인으로는'] },
                { lineId: 't-53-r2', group: 'summary', cells: ['정리 표현', '전망', '앞으로'] },
              ],
            },
          },
        ],
      },
    ],
  }
}

async function renderPrint(document: EbookChapterDocument = printDocument()) {
  const volume = await loadVolumeDefinition('topik/topik-2-recipe')
  if (!volume) throw new Error('volume not registered')
  return render(<EbookChapterRenderer document={document} host={makeHost()} volume={volume} mode="crafted" />)
}

describe('print source fields of the schema', () => {
  it('accepts the source label, continuation, materials, axis, running footer, line roles and hidden headers', () => {
    const parsed = ebookChapterDocumentSchema.safeParse(printDocument())
    expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true)
  })

  it('rejects a material on another page, a material used twice and a value outside the axis', () => {
    expect(ebookChapterDocumentSchema.safeParse(printDocument()).success).toBe(true)
    const otherPage = printDocument()
    const write = otherPage.pages[1]!.blocks[1]!
    if (write.kind !== 'exercise-write') throw new Error('fixture')
    write.payload.items[0]!.materialBlockIds = ['c-bar']
    expect(ebookChapterDocumentSchema.safeParse(otherPage).success).toBe(false)

    const twice = printDocument()
    const choice = twice.pages[0]!.blocks[1]!
    if (choice.kind !== 'exercise-choice') throw new Error('fixture')
    const items = choice.payload.items ?? []
    items.push({ ...items[0]!, itemId: 'k-1-i2', options: choiceOptions('k-1-i2'), correctOptionIds: ['k-1-i2-o1'] })
    expect(ebookChapterDocumentSchema.safeParse(twice).success).toBe(false)

    const outside = printDocument()
    const chart = outside.pages[0]!.blocks[0]!
    if (chart.kind !== 'chart') throw new Error('fixture')
    chart.payload = barChart({ min: 0, max: 50, step: 10 })
    expect(ebookChapterDocumentSchema.safeParse(outside).success).toBe(false)
  })
})

describe('topik recipe print layout', () => {
  it('numbers items by their print label and hides the number of a continued item', async () => {
    const { container } = await renderPrint()
    expect(container.querySelector('[data-item-label="2"]')?.textContent).toContain('2.')
    const continued = container.querySelector('[data-item-label="3"]')
    expect(continued?.hasAttribute('data-item-continued')).toBe(true)
    expect(continued?.textContent).not.toContain('3.')
    expect(container.querySelector('[data-block="w-53"]')?.textContent).toContain('53.')
  })

  it('draws each material inside its item, before the answer area, and nowhere else', async () => {
    const { container } = await renderPrint()
    expect(container.querySelectorAll('[data-block="c-bar"]')).toHaveLength(1)
    expect(container.querySelector('[data-item-materials] [data-block="c-bar"]')).not.toBeNull()
    const write = container.querySelector('[data-block="w-53"]')!
    const table = write.querySelector('[data-item-materials] table')!
    const area = write.querySelector('textarea, [data-write-area], [contenteditable]')
    if (area) expect(table.compareDocumentPosition(area) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('puts a right-column note beside its question and the running text in the footer', async () => {
    const { container } = await renderPrint()
    const row = container.querySelector('[data-region-row]')!
    expect(row.querySelector('[data-block="k-1"]')).not.toBeNull()
    expect(row.querySelector('[data-region-aside] [data-block="n-1"]')).not.toBeNull()
    const footers = [...container.querySelectorAll('[data-running-footer]')].map((footer) => footer.textContent)
    expect(footers).toEqual(['127Chapter 7 • 그래프', '1303급 목표'])
  })

  it('centres the callout in the frame and sets the caption under it', async () => {
    const { container } = await renderPrint()
    const box = container.querySelector('[data-example-captioned]')!
    expect(box.querySelector('[data-line-role="callout"] .eb-callout-ink')?.textContent).toContain('읽지 말고')
    expect(box.lastElementChild?.getAttribute('data-line-role')).toBe('caption')
  })

  it('merges the label cell and keeps the hidden header for screen readers', async () => {
    const { container } = await renderPrint()
    const table = container.querySelector('[data-block="w-53"] table')!
    expect(table.querySelector('thead tr:last-child')?.className).toContain('sr-only')
    expect(table.querySelector('td[rowspan="2"]')?.textContent).toContain('정리 표현')
  })
})

describe('print chart geometry', () => {
  it('uses the axis domain of the data', () => {
    expect(axisScale({ min: 0, max: 120, step: 24 }).ticks).toEqual([0, 24, 48, 72, 96, 120])
    const layout = verticalChartLayout(barChart({ min: 0, max: 100, step: 20 }))
    expect(layout.primaryTicks.map((tick) => tick.value)).toEqual([0, 20, 40, 60, 80, 100])
  })

  it('wraps long labels on several lines and fits the plot to the frame', () => {
    expect(wrapCategoryLabel('공무원/교사 대기업 중소기업', 40).length).toBeGreaterThan(1)
    const wide = {
      ...barChart(),
      categories: ['공무원/교사', '공기업', '대기업', '중소기업'].map((label, idx) => ({ categoryId: `c${String(idx)}`, label })),
      series: [{ seriesId: 's1', label: '비율', values: [23.6, 20, 19.8, 18.6] }],
    }
    expect(verticalChartLayout(wide, { fitWidth: 276 }).width).toBeLessThanOrEqual(276)
  })

  it('places pie labels inside the frame width', () => {
    const layout = pieLayout(
      ['근무 조건', '직업의 안정성', '적성', '월급', '개인의 발전', '기타'].map((label, idx) => ({ label, value: [48, 16, 13, 12, 7, 4][idx]! })),
      '%',
      { fitWidth: 276 },
    )
    expect(layout.width).toBeLessThanOrEqual(276)
    expect(layout.labels).toHaveLength(6)
  })
})
