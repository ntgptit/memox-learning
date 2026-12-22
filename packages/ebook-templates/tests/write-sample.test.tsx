import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  diffExerciseSemantics,
  exerciseRevealOnCheckIds,
  extractGradableItems,
  gradeExerciseBlock,
  type EbookBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'

afterEach(cleanup)

type WriteBlock = Extract<EbookBlock, { kind: 'exercise-write' }>

function writeBlock(): WriteBlock {
  return {
    kind: 'exercise-write',
    blockId: 'ws',
    exerciseVersion: 1,
    payload: {
      prompt: '질문에 답하세요.',
      items: [
        { itemId: 'ws-1', prompt: '주말에 보통 무엇을 해요?', sampleAnswer: '저는 주말에 보통 산책을 해요.' },
        { itemId: 'ws-2', prompt: '좋아하는 계절은 언제예요?' },
        { itemId: 'ws-3', prompt: '친구와 이야기해 보세요.', sampleAnswer: 'A: 어디에 가요?\nB: 시장에 가요.' },
      ],
    },
  }
}

function plainWriteBlock(): WriteBlock {
  const block = writeBlock()
  return { ...block, payload: { ...block.payload, items: block.payload.items.map(({ sampleAnswer: _sample, ...item }) => item) } }
}

function docOf(...blocks: EbookBlock[]): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-5',
    pages: [{ pageId: 'p-12', pageOrder: 1, pageLabel: '12', pageKind: 'exercise', blocks }],
  }
}

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key) => key,
    controls: {
      Button: ({ children, onClick, disabled, ariaDisabled, dataAction, ariaLabel, type = 'button' }) => (
        <button
          type={type}
          onClick={ariaDisabled ? undefined : onClick}
          disabled={disabled}
          aria-disabled={ariaDisabled || undefined}
          data-action={dataAction}
          aria-label={ariaLabel}
        >
          {children}
        </button>
      ),
      Input: () => null,
      Textarea: () => null,
    },
    resolveMediaUrl: (id) => `https://media.example/${id}.webp`,
    answers: {},
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation: true,
    translationLang: 'vi',
    translations: {},
    ...overrides,
  }
}

function answer(blockId: string, itemId: string, value: string, checked: boolean) {
  return { [`${blockId}:${itemId}`]: { value: { kind: 'text' as const, value }, exerciseVersion: 1, checked } }
}

describe('exercise-write sampleAnswer reveal', () => {
  it('lists only write items that carry a sample as revealed on check', () => {
    expect([...exerciseRevealOnCheckIds(writeBlock())]).toEqual(['ws-1', 'ws-3'])
    expect(exerciseRevealOnCheckIds(plainWriteBlock()).size).toBe(0)
  })

  it('keeps grading, reference answers and semantics as before', () => {
    const grade = gradeExerciseBlock(writeBlock(), { 'ws-1': { kind: 'text', value: '집에서 쉬어요.' } })
    expect(grade.items.map((item) => [item.itemId, item.status])).toEqual([['ws-1', 'draft']])
    expect(grade.gradableCount).toBe(0)
    expect(gradeExerciseBlock(plainWriteBlock(), { 'ws-1': { kind: 'text', value: '집에서 쉬어요.' } })).toEqual(grade)
    expect(extractGradableItems(writeBlock()).map((item) => [item.itemId, item.autoGraded, item.referenceAnswer])).toEqual([
      ['ws-1', false, { kind: 'text', value: '저는 주말에 보통 산책을 해요.' }],
      ['ws-2', false, null],
      ['ws-3', false, { kind: 'text', value: 'A: 어디에 가요?\nB: 시장에 가요.' }],
    ])
    expect(diffExerciseSemantics(docOf(writeBlock()), docOf(plainWriteBlock()))).toEqual([])
  })

  it('offers Check for an answered item with a sample and hides the sample until it is checked', () => {
    const onCheckBlock = vi.fn()
    const first = render(
      <EbookChapterRenderer document={docOf(writeBlock())} host={makeHost({ onCheckBlock, answers: answer('ws', 'ws-1', '집에서 쉬어요.', false) })} />,
    )
    expect(first.container.textContent).not.toContain('ebook.drill.showSample')
    expect(first.container.textContent).not.toContain('산책을 해요')
    const check = first.getByText('ebook.exercise.check') as HTMLButtonElement
    expect(check.disabled).toBe(false)
    fireEvent.click(check)
    expect(onCheckBlock).toHaveBeenCalledWith({ blockId: 'ws', exerciseVersion: 1 })
    first.unmount()

    const { container, getAllByText } = render(
      <EbookChapterRenderer document={docOf(writeBlock())} host={makeHost({ answers: answer('ws', 'ws-1', '집에서 쉬어요.', true) })} />,
    )
    expect(getAllByText('ebook.drill.showSample')).toHaveLength(1)
    expect(container.querySelector('[data-grade-badge]')).toBeNull()
    expect(container.textContent).not.toContain('ebook.grade.draft')
    fireEvent.click(getAllByText('ebook.drill.showSample')[0]!)
    expect(container.querySelector('[data-drill-sample="ws-1"]')?.textContent).toBe('저는 주말에 보통 산책을 해요.')
    expect(container.querySelector('textarea')?.disabled).toBe(false)
  })

  it('keeps Check disabled while no item with a sample is answered', () => {
    const { getByText } = render(
      <EbookChapterRenderer document={docOf(writeBlock())} host={makeHost({ answers: answer('ws', 'ws-2', '봄이에요.', false) })} />,
    )
    expect((getByText('ebook.exercise.check') as HTMLButtonElement).getAttribute('aria-disabled')).toBe('true')
  })

  it('shows dialogue samples line by line with their speakers', () => {
    const { container, getByText } = render(
      <EbookChapterRenderer document={docOf(writeBlock())} host={makeHost({ answers: answer('ws', 'ws-3', '가: 안녕?', true) })} />,
    )
    fireEvent.click(getByText('ebook.drill.showSample'))
    const lines = [...(container.querySelector('[data-drill-sample="ws-3"]')?.querySelectorAll('p') ?? [])].map((p) => p.textContent)
    expect(lines).toEqual(['A:어디에 가요?', 'B:시장에 가요.'])
  })

  it('has no Check button and no sample control when no item carries a sample', () => {
    const { container } = render(
      <EbookChapterRenderer document={docOf(plainWriteBlock())} host={makeHost({ answers: answer('ws', 'ws-1', '집에서 쉬어요.', true) })} />,
    )
    expect(container.textContent).not.toContain('ebook.exercise.check')
    expect(container.textContent).not.toContain('ebook.drill.showSample')
  })

  it('reveals the sample of a write part inside an exercise-set after checking', () => {
    const set: EbookBlock = {
      kind: 'exercise-set',
      blockId: 'wset',
      exerciseVersion: 1,
      payload: {
        prompt: '읽고 답하세요.',
        parts: [
          { partId: 'p1', kind: 'exercise-write', payload: { items: [{ itemId: 'wset-1', sampleAnswer: '도서관에서 책을 읽어요.' }] } },
          { partId: 'p2', kind: 'exercise-write', payload: { items: [{ itemId: 'wset-2' }] } },
        ],
      },
    }
    const first = render(<EbookChapterRenderer document={docOf(set)} host={makeHost({ answers: answer('wset', 'wset-1', '집에 있어요.', false) })} />)
    expect((first.getByText('ebook.exercise.check') as HTMLButtonElement).disabled).toBe(false)
    expect(first.container.textContent).not.toContain('ebook.drill.showSample')
    first.unmount()
    const { container, getByText } = render(
      <EbookChapterRenderer document={docOf(set)} host={makeHost({ answers: answer('wset', 'wset-1', '집에 있어요.', true) })} />,
    )
    fireEvent.click(getByText('ebook.drill.showSample'))
    expect(container.querySelector('[data-drill-sample="wset-1"]')?.textContent).toBe('도서관에서 책을 읽어요.')
    expect(container.textContent).not.toContain('ebook.grade.draft')
  })
})
