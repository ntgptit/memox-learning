import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  diffExerciseSemantics,
  ebookBlockSchema,
  gradeExerciseBlock,
  type EbookBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'

afterEach(cleanup)

type MatchBlock = Extract<EbookBlock, { kind: 'exercise-match' }>

function groupedMatchBlock(): MatchBlock {
  return {
    blockId: 'g-match',
    kind: 'exercise-match',
    exerciseVersion: 1,
    payload: {
      prompt: '듣고 이름과 직업을 연결하세요.',
      audioCue: { cueId: 'g-cue', trackKey: 'cd1-track-08', assetId: null, label: 'CD1 TRACK 08' },
      leftItems: [
        { itemId: 'g1-i1', label: '최정우' },
        { itemId: 'g1-i2', label: '만' },
        { itemId: 'g2-i1', label: '박수빈' },
        { itemId: 'g2-i2', label: '화' },
      ],
      rightOptions: [
        { optionId: 'g1-a', label: 'ⓐ', assetId: 'm-teacher' },
        { optionId: 'g1-b', label: 'ⓑ', assetId: 'm-student' },
        { optionId: 'g1-c', label: 'ⓒ', assetId: 'm-office' },
        { optionId: 'g2-a', label: 'ⓐ', assetId: 'f-teacher' },
        { optionId: 'g2-b', label: 'ⓑ', assetId: 'f-doctor' },
        { optionId: 'g2-c', label: 'ⓒ', assetId: 'f-office' },
      ],
      pairs: [
        { itemId: 'g1-i1', optionId: 'g1-c' },
        { itemId: 'g1-i2', optionId: 'g1-b' },
        { itemId: 'g2-i1', optionId: 'g2-a' },
        { itemId: 'g2-i2', optionId: 'g2-b' },
      ],
      groups: [
        { itemIds: ['g1-i1', 'g1-i2'], optionIds: ['g1-a', 'g1-b', 'g1-c'] },
        { itemIds: ['g2-i1', 'g2-i2'], optionIds: ['g2-a', 'g2-b', 'g2-c'] },
      ],
    },
  }
}

function docOf(block: MatchBlock): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-1',
    pages: [{ pageId: 'p-40', pageOrder: 1, pageLabel: '40', pageKind: 'listening-page', blocks: [block] }],
  }
}

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key, values) => (values ? `${key}:${JSON.stringify(values)}` : key),
    controls: {
      Button: ({ children, onClick, disabled, ariaLabel, type = 'button' }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
          {children}
        </button>
      ),
      Input: () => null,
      Textarea: () => null,
    },
    resolveMediaUrl: (id) => `https://media.example/${id}.png`,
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

describe('exercise-match groups: schema', () => {
  it('accepts a payload whose groups partition every item and option', () => {
    expect(ebookBlockSchema.safeParse(groupedMatchBlock()).success).toBe(true)
  })

  it('still accepts a payload without groups', () => {
    const block = groupedMatchBlock()
    delete block.payload.groups
    expect(ebookBlockSchema.safeParse(block).success).toBe(true)
  })

  it('refuses an item or option missing from every group, or placed in two groups', () => {
    const missingItem = groupedMatchBlock()
    missingItem.payload.groups![1]!.itemIds = ['g2-i1']
    expect(ebookBlockSchema.safeParse(missingItem).success).toBe(false)

    const missingOption = groupedMatchBlock()
    missingOption.payload.groups![0]!.optionIds = ['g1-a', 'g1-b']
    expect(ebookBlockSchema.safeParse(missingOption).success).toBe(false)

    const twice = groupedMatchBlock()
    twice.payload.groups![1]!.itemIds = ['g2-i1', 'g2-i2', 'g1-i1']
    expect(ebookBlockSchema.safeParse(twice).success).toBe(false)

    const unknown = groupedMatchBlock()
    unknown.payload.groups![1]!.optionIds = ['g2-a', 'g2-b', 'g2-c', 'nope']
    expect(ebookBlockSchema.safeParse(unknown).success).toBe(false)
  })

  it('refuses a pair whose option sits in another group than its item', () => {
    const crossed = groupedMatchBlock()
    crossed.payload.pairs[0] = { itemId: 'g1-i1', optionId: 'g2-c' }
    expect(ebookBlockSchema.safeParse(crossed).success).toBe(false)
  })

  it('refuses a single group', () => {
    const single = groupedMatchBlock()
    single.payload.groups = [
      { itemIds: ['g1-i1', 'g1-i2', 'g2-i1', 'g2-i2'], optionIds: ['g1-a', 'g1-b', 'g1-c', 'g2-a', 'g2-b', 'g2-c'] },
    ]
    expect(ebookBlockSchema.safeParse(single).success).toBe(false)
  })
})

describe('exercise-match groups: grading and semantics', () => {
  it('grades every item of every group in one block', () => {
    const grade = gradeExerciseBlock(groupedMatchBlock(), {
      'g1-i1': { kind: 'match', optionId: 'g1-c' },
      'g1-i2': { kind: 'match', optionId: 'g1-a' },
      'g2-i1': { kind: 'match', optionId: 'g2-a' },
      'g2-i2': { kind: 'match', optionId: 'g2-b' },
    })
    expect(grade).toMatchObject({ gradableCount: 4, correctCount: 3 })
  })

  it('treats moving an option to another group as an options change', () => {
    const before = docOf(groupedMatchBlock())
    const afterBlock = groupedMatchBlock()
    afterBlock.payload.groups = [
      { itemIds: ['g1-i1', 'g1-i2'], optionIds: ['g1-a', 'g1-b', 'g1-c', 'g2-c'] },
      { itemIds: ['g2-i1', 'g2-i2'], optionIds: ['g2-a', 'g2-b'] },
    ]
    const violations = diffExerciseSemantics(before, docOf(afterBlock))
    expect(violations.map((v) => [v.itemId, v.reason])).toEqual([
      ['g1-i1', 'options_changed'],
      ['g1-i2', 'options_changed'],
      ['g2-i1', 'options_changed'],
      ['g2-i2', 'options_changed'],
    ])
  })
})

describe('exercise-match groups: renderer', () => {
  it('numbers the groups, not the names, and offers only the group options on each row', () => {
    const onAnswerChange = vi.fn()
    const { container } = render(
      <EbookChapterRenderer document={docOf(groupedMatchBlock())} host={makeHost({ onAnswerChange })} />,
    )

    const groups = container.querySelectorAll<HTMLElement>('[data-match-group]')
    expect(groups).toHaveLength(2)
    expect(container.querySelectorAll('[data-visual-legend]')).toHaveLength(2)
    expect(screen.getAllByText('CD1 TRACK 08')).toHaveLength(1)

    const first = groups[0]!
    const second = groups[1]!
    expect(first.querySelectorAll('[data-match-group-number]')).toHaveLength(1)
    expect(first.querySelector('[data-match-group-number]')?.textContent).toBe('1')
    expect(second.querySelector('[data-match-group-number]')?.textContent).toBe('2')
    expect(container.querySelectorAll('[data-numbered-row]')).toHaveLength(0)

    expect(first.querySelectorAll('img[src="https://media.example/m-teacher.png"]')).toHaveLength(1)
    expect(first.querySelectorAll('img[src="https://media.example/f-teacher.png"]')).toHaveLength(0)
    expect(second.querySelectorAll('img[src="https://media.example/f-doctor.png"]')).toHaveLength(1)

    const manRow = within(first).getByText('만').closest('[data-match-row]') as HTMLElement
    expect(within(manRow).getAllByRole('button')).toHaveLength(3)

    const hwaRow = within(second).getByText('화').closest('[data-match-row]') as HTMLElement
    fireEvent.click(within(hwaRow).getByRole('button', { name: 'ⓑ' }))
    expect(onAnswerChange).toHaveBeenCalledWith(
      { blockId: 'g-match', itemId: 'g2-i2', exerciseVersion: 1 },
      { kind: 'match', optionId: 'g2-b' },
    )
  })

  it('keeps the numbered rows of a match block without groups', () => {
    const block = groupedMatchBlock()
    delete block.payload.groups
    const { container } = render(<EbookChapterRenderer document={docOf(block)} host={makeHost()} />)
    expect(container.querySelectorAll('[data-match-group]')).toHaveLength(0)
    expect(container.querySelectorAll('[data-numbered-row]')).toHaveLength(4)
  })

  it('frames the answer rows with the same edges as the picture legend above them', () => {
    const grouped = render(<EbookChapterRenderer document={docOf(groupedMatchBlock())} host={makeHost()} />)
    for (const group of grouped.container.querySelectorAll<HTMLElement>('[data-match-group]')) {
      const legend = group.querySelector<HTMLElement>('[data-visual-legend]')!
      const rows = group.querySelector<HTMLElement>('[data-match-rows]')!
      for (const cls of rows.className.split(' ')) expect(legend.classList).toContain(cls)
      expect(rows.className).toContain('max-w-2xl')
    }
    grouped.unmount()

    const flat = groupedMatchBlock()
    delete flat.payload.groups
    const flatView = render(<EbookChapterRenderer document={docOf(flat)} host={makeHost()} />)
    const legend = flatView.container.querySelector<HTMLElement>('[data-visual-legend]')!
    const rows = flatView.container.querySelector<HTMLElement>('[data-match-rows]')!
    for (const cls of rows.className.split(' ')) expect(legend.classList).toContain(cls)
    flatView.unmount()

    const textOnly = groupedMatchBlock()
    delete textOnly.payload.groups
    textOnly.payload.rightOptions = textOnly.payload.rightOptions.map(({ optionId, label }) => ({ optionId, label }))
    const textView = render(<EbookChapterRenderer document={docOf(textOnly)} host={makeHost()} />)
    expect(textView.container.querySelector('[data-visual-legend]')).toBeNull()
    expect(textView.container.querySelector('[data-match-rows]')?.className).toBe('')
  })

  it('gives text match labels one fixed column so long options start at the same edge on every row', () => {
    const textOptions = (block: MatchBlock) =>
      block.payload.rightOptions.map(({ optionId }, index) => ({
        optionId,
        label: `ⓐ 신입생에게 학교 수업과 대학 생활에 대해 안내하는 것 ${String(index)}`,
      }))
    const flat = groupedMatchBlock()
    delete flat.payload.groups
    flat.payload.rightOptions = textOptions(flat)
    const grouped = groupedMatchBlock()
    grouped.payload.rightOptions = textOptions(grouped)
    for (const block of [flat, grouped]) {
      const view = render(<EbookChapterRenderer document={docOf(block)} host={makeHost()} />)
      const rows = view.container.querySelectorAll<HTMLElement>('[data-match-row]')
      expect(rows).toHaveLength(4)
      for (const row of rows) {
        const [label, options] = [...row.children] as HTMLElement[]
        expect(label!.classList).toContain('sm:shrink-0')
        expect(label!.classList).toContain('sm:w-1/3')
        expect(options!.classList).toContain('sm:min-w-0')
        expect(options!.classList).toContain('sm:flex-1')
      }
      view.unmount()
    }
  })

  it('keeps a picture match label at most half the row so the answer badges stay at the legend edge', () => {
    for (const withGroups of [true, false]) {
      const block = groupedMatchBlock()
      if (!withGroups) delete block.payload.groups
      const view = render(<EbookChapterRenderer document={docOf(block)} host={makeHost()} />)
      const rows = view.container.querySelectorAll<HTMLElement>('[data-match-row]')
      expect(rows).toHaveLength(4)
      for (const row of rows) {
        const label = row.children[0] as HTMLElement
        expect(label.classList).toContain('sm:shrink-0')
        expect(label.classList).toContain('sm:max-w-1/2')
        expect(label.classList).not.toContain('sm:w-1/3')
      }
      view.unmount()
    }
  })
})
