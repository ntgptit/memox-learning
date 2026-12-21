import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import { ebookBlockSchema, gradeExerciseBlock, type EbookBlock, type EbookChapterDocument, type EbookExerciseBlock } from '../src/core/schema/index.ts'

afterEach(cleanup)

function barOption(optionId: string, label: string, values: number[]) {
  return {
    optionId,
    label,
    chart: {
      chartType: 'bar' as const,
      title: '동아리 회원 수',
      unit: '명',
      categories: [
        { categoryId: 'y1', label: '2024' },
        { categoryId: 'y2', label: '2025' },
      ],
      series: [{ seriesId: 'n', label: '회원', values }],
    },
  }
}

function chartChoice(): EbookExerciseBlock {
  return ebookBlockSchema.parse({
    kind: 'exercise-choice',
    blockId: 'q1',
    exerciseVersion: 1,
    payload: {
      items: [
        {
          itemId: 'q1-1',
          prompt: '다음을 듣고 알맞은 그래프를 고르십시오.',
          options: [barOption('o1', '①', [10, 20]), barOption('o2', '②', [20, 10]), barOption('o3', '③', [15, 15]), barOption('o4', '④', [5, 30])],
          correctOptionIds: ['o2'],
        },
      ],
    },
  }) as EbookExerciseBlock
}

function docOf(...blocks: EbookBlock[]): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'topik/topik-2-recipe',
    pages: [{ pageId: 'p1', pageOrder: 1, pageLabel: '1', pageKind: 'exercise', blocks }],
  }
}

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key, values) => (values ? `${key} ${Object.values(values).join(' ')}` : key),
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
    ...overrides,
  }
}

describe('TR-G3 chart choice options: schema', () => {
  it('accepts a chart on an option and keeps options without one unchanged', () => {
    expect(() => chartChoice()).not.toThrow()
    const plain = ebookBlockSchema.safeParse({
      kind: 'exercise-choice',
      blockId: 'q2',
      exerciseVersion: 1,
      payload: { items: [{ itemId: 'q2-1', options: [{ optionId: 'a', label: '가' }, { optionId: 'b', label: '나' }], correctOptionIds: ['a'] }] },
    })
    expect(plain.success).toBe(true)
  })

  it('rejects a chart combined with an image or a flag, and an invalid chart', () => {
    const withImage = { ...barOption('o1', '①', [1, 2]), assetId: 'media:shoe' }
    const bad = ebookBlockSchema.safeParse({
      kind: 'exercise-choice',
      blockId: 'q3',
      exerciseVersion: 1,
      payload: { items: [{ itemId: 'q3-1', options: [withImage, barOption('o2', '②', [2, 1])], correctOptionIds: ['o1'] }] },
    })
    expect(bad.success).toBe(false)
    expect(bad.error?.issues.map((issue) => issue.path.join('.'))).toContain('payload.items.0.options.0.chart')

    const mismatch = barOption('o1', '①', [1])
    const invalid = ebookBlockSchema.safeParse({
      kind: 'exercise-choice',
      blockId: 'q4',
      exerciseVersion: 1,
      payload: { items: [{ itemId: 'q4-1', options: [mismatch, barOption('o2', '②', [2, 1])], correctOptionIds: ['o1'] }] },
    })
    expect(invalid.success).toBe(false)
  })
})

describe('TR-G3 chart choice options: grading', () => {
  it('grades by option id, the chart does not need media', () => {
    const block = chartChoice()
    expect(gradeExerciseBlock(block, { 'q1-1': { kind: 'choice', optionIds: ['o2'] } })).toMatchObject({
      unavailableMediaCount: 0,
      items: [{ itemId: 'q1-1', status: 'correct' }],
    })
    expect(gradeExerciseBlock(block, { 'q1-1': { kind: 'choice', optionIds: ['o4'] } })).toMatchObject({
      items: [{ itemId: 'q1-1', status: 'incorrect' }],
    })
  })
})

describe('TR-G3 chart choice options: render', () => {
  it('draws one chart card per option in the visual grid, and a click picks the option', () => {
    const host = makeHost()
    const { container, getByRole } = render(<EbookChapterRenderer document={docOf(chartChoice())} host={host} />)
    const grid = container.querySelector('[data-choice-layout="image-grid"]')
    expect(grid).not.toBeNull()
    const cards = grid?.querySelectorAll('[data-chart-option]') ?? []
    expect(cards).toHaveLength(4)
    expect(grid?.querySelectorAll('figure[data-chart] svg')).toHaveLength(4)
    const second = getByRole('button', { name: '②' })
    expect(second.getAttribute('aria-describedby')).toBeTruthy()
    expect(container.querySelector(`#${CSS.escape(second.getAttribute('aria-describedby') ?? '')} figure`)).not.toBeNull()
    fireEvent.click(second)
    expect(host.onAnswerChange).toHaveBeenCalledWith(expect.anything(), { kind: 'choice', optionIds: ['o2'] })
  })

  it('marks the picked chart card as selected', () => {
    const host = makeHost({ answers: { 'q1:q1-1': { value: { kind: 'choice', optionIds: ['o3'] }, exerciseVersion: 1 } } })
    const { getByRole } = render(<EbookChapterRenderer document={docOf(chartChoice())} host={host} />)
    const third = getByRole('button', { name: '③' })
    expect(third.getAttribute('aria-pressed')).toBe('true')
    expect(third.closest('[data-chart-option]')?.hasAttribute('data-choice-selected')).toBe(true)
  })
  it('stacks a pie option: compact frame never puts the legend beside the pie, at any viewport', () => {
    const pie = (optionId: string, label: string, values: number[]) => ({
      optionId,
      label,
      chart: {
        chartType: 'pie' as const,
        title: '운동별 참여율',
        unit: '%',
        categories: [
          { categoryId: 'a', label: '걷기' },
          { categoryId: 'b', label: '헬스' },
          { categoryId: 'c', label: '등산' },
        ],
        series: [{ seriesId: 's', label: '비율', values }],
      },
    })
    const block = ebookBlockSchema.parse({
      kind: 'exercise-choice',
      blockId: 'q2',
      exerciseVersion: 1,
      payload: { items: [{ itemId: 'q2-1', options: [pie('p1', '①', [60, 25, 15]), pie('p2', '②', [15, 25, 60])], correctOptionIds: ['p1'] }] },
    }) as EbookExerciseBlock
    const { container } = render(<EbookChapterRenderer document={docOf(block)} host={makeHost()} />)
    const frames = [...container.querySelectorAll('[data-chart-option] [data-chart-frame]')]
    expect(frames).toHaveLength(2)
    for (const frame of frames) {
      expect(frame.className).not.toMatch(/(^|\s)\w+:flex-row/)
      expect(frame.querySelector('[data-chart-legend]')?.className).toMatch(/flex-wrap/)
    }
  })
})
