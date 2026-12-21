import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { KOREAN_GENERAL_UNIT1_DOCUMENT } from '../fixtures/korean-general-book1-unit1.ts'
import { BOOK1_ITEM_HINT_BLOCKS } from '../fixtures/korean-general-book1-item-hints.ts'
import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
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

function docOf(...blocks: readonly EbookBlock[]): EbookChapterDocument {
  return {
    ...KOREAN_GENERAL_UNIT1_DOCUMENT,
    pages: [{ pageId: 'p-hint', pageOrder: 1, pageLabel: '1', pageKind: 'exercise', blocks: [...blocks] }],
  }
}

function makeHost(): EbookRuntimeHost {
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
  }
}

function renderBlocks(...blocks: readonly EbookBlock[]) {
  return render(<EbookChapterRenderer document={docOf(...blocks)} host={makeHost()} volume={null} mode="reading" />)
}

function describedText(element: Element): string {
  const ids = (element.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean)
  return ids.map((id) => element.ownerDocument.getElementById(id)?.textContent ?? '').join(' ')
}

const fillBlock: EbookBlock = {
  kind: 'exercise-fill',
  blockId: 'f-hint',
  exerciseVersion: 1,
  payload: {
    items: [
      {
        itemId: 'f-hint-1',
        hint: '__크다__',
        promptBefore: '이 치마는 작아요. ↔',
        acceptedAnswers: ['이 치마는 커요'],
      },
      {
        itemId: 'f-hint-2',
        hint: '50살',
        assetId: 'b1-fam-father',
        segments: [
          { kind: 'text', text: '아버지의 ' },
          { kind: 'blank', blankId: 'f-hint-2-b1', acceptedAnswers: ['연세'] },
          { kind: 'text', text: '는 ' },
          { kind: 'choice', choiceId: 'f-hint-2-c1', options: [{ optionId: 'a', label: '쉰' }, { optionId: 'b', label: '마흔' }], correctOptionId: 'a' },
          { kind: 'text', text: '이십니다.' },
        ],
      },
    ],
  },
}

const choiceBlock: EbookBlock = {
  kind: 'exercise-choice',
  blockId: 'c-hint',
  exerciseVersion: 1,
  payload: {
    items: [
      {
        itemId: 'c-hint-1',
        prompt: '어디에 가요?',
        hint: '**학교** 근처',
        options: [
          { optionId: 'o1', label: '도서관' },
          { optionId: 'o2', label: '병원' },
          { optionId: 'o3', label: '시장' },
        ],
        correctOptionIds: ['o1'],
      },
    ],
  },
}

const orderBlock: EbookBlock = {
  kind: 'exercise-order',
  blockId: 'o-hint',
  exerciseVersion: 1,
  payload: {
    items: [
      {
        itemId: 'o-hint-1',
        prompt: '문장을 만드십시오.',
        hint: '주어 → 목적어 → 동사',
        tokens: [
          { optionId: 't1', text: '저는' },
          { optionId: 't2', text: '사과를' },
          { optionId: 't3', text: '먹어요' },
        ],
        correctOrders: [['t1', 't2', 't3']],
      },
    ],
  },
}

function withoutHints(block: EbookBlock): EbookBlock {
  return JSON.parse(JSON.stringify(block, (key, value: unknown) => (key === 'hint' ? undefined : value))) as EbookBlock
}

describe('item hint on fill, choice and order', () => {
  it('shows the fill hint above the blank and describes every blank and choice group of the item', () => {
    const { container } = renderBlocks(fillBlock)
    const hints = [...container.querySelectorAll('[data-item-hint]')]
    expect(hints.map((hint) => hint.textContent)).toEqual(['크다', '50살'])
    expect(hints[0]?.querySelector('strong, em, u, b, mark, span')).not.toBeNull()
    expect(container.textContent).not.toContain('__')

    const inputs = [...container.querySelectorAll('input[data-ebook-blank]')]
    expect(inputs).toHaveLength(2)
    expect(describedText(inputs[0]!)).toBe('크다')
    expect(describedText(inputs[1]!)).toBe('50살')
    const choiceGroup = container.querySelector('[data-fill-choice="f-hint-2-c1"] [role="group"]')
    expect(choiceGroup && describedText(choiceGroup)).toBe('50살')

    for (const [idx, input] of inputs.entries()) {
      const hint = hints[idx]!
      expect(hint.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    }
    const head = container.querySelector('[data-fill-hint-head]')
    expect(head?.querySelector('img')).not.toBeNull()
    expect(head?.querySelector('[data-item-hint]')?.textContent).toBe('50살')
  })

  it('shows the choice hint under the prompt and describes the option group with it', () => {
    const { container } = renderBlocks(choiceBlock)
    const hint = container.querySelector('[data-item-hint]')
    expect(hint?.textContent).toBe('학교 근처')
    const group = container.querySelector('[role="group"][aria-describedby]')
    expect(group?.getAttribute('aria-label')).toBe('어디에 가요?')
    expect(group && describedText(group)).toBe('학교 근처')
    expect(group?.querySelectorAll('button')).toHaveLength(3)
    expect(hint!.compareDocumentPosition(group!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows the order hint under the prompt and describes the answer zone and the token list with it', () => {
    const { container } = renderBlocks(orderBlock)
    expect(container.querySelector('[data-item-hint]')?.textContent).toBe('주어 → 목적어 → 동사')
    for (const selector of ['[data-order-placed]', '[data-order-tokens]']) {
      const zone = container.querySelector(selector)
      expect(zone?.getAttribute('role')).toBe('group')
      expect(zone && describedText(zone)).toBe('주어 → 목적어 → 동사')
    }
  })

  it('renders nothing extra for items without a hint', () => {
    const plain = [fillBlock, choiceBlock, orderBlock].map(withoutHints)
    const { container } = renderBlocks(...plain)
    expect(container.querySelector('[data-item-hint]')).toBeNull()
    expect(container.querySelector('[data-fill-hint-head]')).toBeNull()
    expect(container.querySelector('[aria-describedby]')).toBeNull()
    expect(container.querySelector('[data-order-placed][role]')).toBeNull()
    expect(container.querySelector('[data-choice-layout][role]')).toBeNull()
  })

  it('leaves grading unchanged', () => {
    const answers = { 'f-hint-1': { kind: 'text' as const, value: '이 치마는 커요' }, 'f-hint-2-b1': { kind: 'text' as const, value: '연세' } }
    expect(gradeExerciseBlock(fillBlock as Extract<EbookBlock, { kind: 'exercise-fill' }>, answers)).toEqual(
      gradeExerciseBlock(withoutHints(fillBlock) as Extract<EbookBlock, { kind: 'exercise-fill' }>, answers),
    )
    const pick = { 'c-hint-1': { kind: 'choice' as const, optionIds: ['o1'] } }
    expect(gradeExerciseBlock(choiceBlock as Extract<EbookBlock, { kind: 'exercise-choice' }>, pick)).toEqual(
      gradeExerciseBlock(withoutHints(choiceBlock) as Extract<EbookBlock, { kind: 'exercise-choice' }>, pick),
    )
  })
})

describe('real Book 1 fill items with a hint', () => {
  const items = BOOK1_ITEM_HINT_BLOCKS.flatMap((block) => (block.kind === 'exercise-fill' ? (block.payload.items ?? []) : []))
  const hints = items.flatMap((item) => (item.hint === undefined ? [] : [item.hint]))

  it('copies the 7 published hints of U07 p.165 and U10 p.225', () => {
    expect(hints).toEqual(['크다', '싸다', '나쁘다', '예쁘다', '50살 / 5월 7일', '학교 선생님 → 주부', '중국 음식'])
    expect(ebookChapterDocumentSchema.safeParse(docOf(...BOOK1_ITEM_HINT_BLOCKS)).success).toBe(true)
  })

  it.each([
    ['fallback kit', null],
    ['book 1 kit', 'korean-general/book-1'],
  ] as const)('shows every hint and describes every blank with it in the %s', async (_label, templateKey) => {
    const volume = templateKey ? await loadVolumeDefinition(templateKey) : null
    const { container } = render(
      <EbookChapterRenderer document={docOf(...BOOK1_ITEM_HINT_BLOCKS)} host={makeHost()} volume={volume} mode={volume ? 'crafted' : 'reading'} />,
    )
    expect([...container.querySelectorAll('[data-item-hint]')].map((hint) => hint.textContent)).toEqual(hints)
    const inputs = [...container.querySelectorAll('input[data-ebook-blank]')]
    expect(inputs).toHaveLength(10)
    const described = inputs.map(describedText)
    expect(described).toEqual(['크다', '싸다', '나쁘다', '예쁘다', '50살 / 5월 7일', '50살 / 5월 7일', '학교 선생님 → 주부', '학교 선생님 → 주부', '중국 음식', '중국 음식'])
  })
})
