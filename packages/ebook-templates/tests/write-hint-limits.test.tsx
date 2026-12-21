import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { KOREAN_GENERAL_UNIT1_DOCUMENT } from '../fixtures/korean-general-book1-unit1.ts'
import { BOOK1_WRITE_LIMIT_BLOCKS, BOOK2_WRITE_LIMIT_BLOCKS } from '../fixtures/korean-general-book12-write-limits.ts'
import { countWriteChars, writeLengthState } from '../src/core/primitives/index.ts'
import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookAnswerState,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
} from '../src/core/renderer/index.ts'
import {
  ebookChapterDocumentSchema,
  gradeExerciseBlock,
  type EbookBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

type WriteBlock = Extract<EbookBlock, { kind: 'exercise-write' }>
type WriteItem = WriteBlock['payload']['items'][number]

function writeBlock(item: Partial<WriteItem>): WriteBlock {
  return {
    kind: 'exercise-write',
    blockId: 'w-limit',
    exerciseVersion: 1,
    payload: {
      prompt: '자기소개를 써 보십시오.',
      items: [{ itemId: 'w-limit-1', prompt: '나의 하루', ...item }],
    },
  }
}

function docOf(...blocks: readonly EbookBlock[]): EbookChapterDocument {
  return {
    ...KOREAN_GENERAL_UNIT1_DOCUMENT,
    pages: [{ pageId: 'p-write', pageOrder: 1, pageLabel: '1', pageKind: 'exercise', blocks: [...blocks] }],
  }
}

function textAnswer(value: string): Record<string, EbookAnswerState> {
  return { 'w-limit:w-limit-1': { value: { kind: 'text', value }, exerciseVersion: 1 } }
}

function makeHost(answers: Record<string, EbookAnswerState> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled, ariaLabel, type = 'button' }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
          {children}
        </button>
      ),
      Input: () => null,
      Textarea: () => null,
    },
    resolveMediaUrl: (id) => `https://media.example/${id}.webp`,
    answers,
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
  }
}

function renderBlock(block: WriteBlock, answers: Record<string, EbookAnswerState> = {}) {
  return render(<EbookChapterRenderer document={docOf(block)} host={makeHost(answers)} volume={null} mode="reading" />)
}

function liveText(container: HTMLElement): string | null {
  return container.querySelector('[data-write-counter] [aria-live="polite"]')?.textContent ?? null
}

describe('exercise-write hint', () => {
  it('shows the hint under the prompt and above the answer box, underlined, and ties it to the box', () => {
    const { container } = renderBlock(writeBlock({ hint: '저는 … __할 수 있습니다__.' }))
    const hint = container.querySelector('[data-item-hint]')
    const area = container.querySelector('textarea')
    expect(hint?.textContent).toBe('저는 … 할 수 있습니다.')
    expect(hint?.querySelector('u.eb-text-underline')?.textContent).toBe('할 수 있습니다')
    expect(hint?.className).toContain('eb-muted-ink')
    expect(area?.getAttribute('aria-describedby')).toBe(hint?.id)
    expect(hint && area ? hint.compareDocumentPosition(area) & Node.DOCUMENT_POSITION_FOLLOWING : 0).toBeTruthy()
    const prompt = [...container.querySelectorAll('span')].find((node) => node.textContent === '나의 하루')
    expect(prompt && hint ? prompt.compareDocumentPosition(hint) & Node.DOCUMENT_POSITION_FOLLOWING : 0).toBeTruthy()
    expect(container.querySelector('[data-write-counter]')).toBeNull()
  })
})

describe('exercise-write character limits', () => {
  it('counts towards minChars without blocking, and announces only when the state changes', () => {
    const block = writeBlock({ minChars: 20 })
    const { container, rerender } = renderBlock(block, textAnswer('안녕하세요'))
    const counter = container.querySelector('[data-write-counter]')
    expect(counter?.getAttribute('data-write-counter')).toBe('under')
    expect(counter?.querySelector('[aria-hidden="true"]')?.textContent).toBe('5 / min 20')
    expect(liveText(container)).toBe('Fewer than 20 characters')
    const liveId = container.querySelector('[data-write-counter] [aria-live="polite"]')?.id
    expect(container.querySelector('textarea')?.getAttribute('aria-describedby')).toBe(liveId)

    rerender(<EbookChapterRenderer document={docOf(block)} host={makeHost(textAnswer('안녕하세요 저는'))} volume={null} mode="reading" />)
    expect(container.querySelector('[data-write-counter] [aria-hidden="true"]')?.textContent).toBe('8 / min 20')
    expect(liveText(container)).toBe('Fewer than 20 characters')

    const long = '저는 베트남에서 온 학생입니다. 한국어를 공부합니다.'
    rerender(<EbookChapterRenderer document={docOf(block)} host={makeHost(textAnswer(long))} volume={null} mode="reading" />)
    expect(container.querySelector('[data-write-counter]')?.getAttribute('data-write-counter')).toBe('within')
    expect(liveText(container)).toBe('Length is within the limit')
    expect(container.querySelector('textarea')?.hasAttribute('disabled')).toBe(false)
  })

  it('keeps text past maxChars and turns the counter to the warning tone', () => {
    const over = '가'.repeat(45)
    const { container } = renderBlock(writeBlock({ maxChars: 40 }), textAnswer(over))
    const counter = container.querySelector('[data-write-counter]')
    expect(counter?.getAttribute('data-write-counter')).toBe('over')
    expect(counter?.className).toContain('eb-write-counter')
    expect(counter?.querySelector('[aria-hidden="true"]')?.textContent).toBe('45 / 40')
    expect(liveText(container)).toBe('More than 40 characters')
    expect((container.querySelector('textarea') as HTMLTextAreaElement | null)?.value).toBe(over)
  })

  it('shows both bounds when the item has both', () => {
    const { container } = renderBlock(writeBlock({ minChars: 10, maxChars: 40 }), textAnswer('가나다'))
    expect(container.querySelector('[data-write-counter] [aria-hidden="true"]')?.textContent).toBe('3 / 40 (min 10)')
  })

  it('renders nothing extra when the item has no hint and no limit', () => {
    const { container } = renderBlock(writeBlock({}), textAnswer('안녕하세요'))
    expect(container.querySelector('[data-item-hint]')).toBeNull()
    expect(container.querySelector('[data-write-counter]')).toBeNull()
    expect(container.querySelector('[aria-live]')).toBeNull()
    expect(container.querySelector('textarea')?.hasAttribute('aria-describedby')).toBe(false)
  })

  it('counts code points and orders the states', () => {
    expect(countWriteChars('한국어 공부')).toBe(6)
    expect(writeLengthState(3, 5, undefined)).toBe('under')
    expect(writeLengthState(5, 5, 10)).toBe('within')
    expect(writeLengthState(11, 5, 10)).toBe('over')
    expect(writeLengthState(0, undefined, 10)).toBe('within')
  })

  it('leaves grading and the check button unchanged', () => {
    const plain = writeBlock({})
    const limited = writeBlock({ minChars: 20, maxChars: 40, hint: '힌트' })
    for (const value of ['', '짧음', '가'.repeat(60)]) {
      const answers = { 'w-limit-1': { kind: 'text' as const, value } }
      expect(gradeExerciseBlock(limited, answers)).toEqual(gradeExerciseBlock(plain, answers))
    }
    const { container } = renderBlock(limited, textAnswer('가'.repeat(60)))
    expect([...container.querySelectorAll('button')].map((button) => button.textContent)).not.toContain('Check')
  })
})

describe('real Book 1–2 write items with a hint or a limit', () => {
  const blocks = [...BOOK1_WRITE_LIMIT_BLOCKS, ...BOOK2_WRITE_LIMIT_BLOCKS]
  const items = blocks.flatMap((block) => (block.kind === 'exercise-write' ? block.payload.items : []))

  it('copies the published counts: 13 hints in Book 2 and 60 limited items', () => {
    const book2Items = BOOK2_WRITE_LIMIT_BLOCKS.flatMap((block) => (block.kind === 'exercise-write' ? block.payload.items : []))
    expect(book2Items.filter((item) => item.hint !== undefined)).toHaveLength(13)
    expect(items.filter((item) => item.minChars !== undefined || item.maxChars !== undefined)).toHaveLength(60)
    expect(ebookChapterDocumentSchema.safeParse(docOf(...blocks)).success).toBe(true)
  })

  it.each([
    ['fallback kit', null],
    ['book 2 kit', 'korean-general/book-2'],
  ] as const)('renders every hint and counter with the %s', async (_label, templateKey) => {
    const volume = templateKey ? await loadVolumeDefinition(templateKey) : null
    const { container } = render(
      <EbookChapterRenderer document={docOf(...blocks)} host={makeHost()} volume={volume} mode={volume ? 'crafted' : 'reading'} />,
    )
    expect(container.querySelectorAll('[data-item-hint]')).toHaveLength(13)
    expect(container.querySelectorAll('[data-write-counter]')).toHaveLength(60)
    for (const area of container.querySelectorAll('textarea')) {
      for (const id of (area.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean)) {
        expect(container.ownerDocument.getElementById(id), id).not.toBeNull()
      }
    }
    expect(container.textContent).not.toMatch(/\{(count|min|max)\}/)
  })
})
