import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  diffExerciseSemantics,
  ebookBlockSchema,
  ebookChapterDocumentSchema,
  exerciseSetPartAnswerIds,
  extractGradableItems,
  extractTranslationKeys,
  findDuplicateItemIndexIssues,
  findUnexpectedLocalizedText,
  gradeExerciseBlock,
  migrateEbookDocument,
  translationKey,
  type EbookBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'

afterEach(cleanup)

type SetBlock = Extract<EbookBlock, { kind: 'exercise-set' }>
type TablePart = Extract<SetBlock['payload']['parts'][number], { kind: 'exercise-table' }>

function tableSet(): SetBlock {
  return {
    kind: 'exercise-set',
    blockId: 'ts',
    exerciseVersion: 1,
    payload: {
      prompt: '듣고 답하세요.',
      audioCue: { cueId: 'ts-cue', trackKey: 'cd1-track-35', assetId: null, label: 'TRACK 35' },
      parts: [
        {
          partId: 'p1',
          kind: 'exercise-choice',
          prompt: '알맞은 것을 고르세요.',
          payload: {
            items: [
              {
                itemId: 'ts-c1',
                options: [
                  { optionId: 'ts-c1-a', label: '가방' },
                  { optionId: 'ts-c1-b', label: '우산' },
                ],
                correctOptionIds: ['ts-c1-a'],
              },
            ],
          },
        },
        {
          partId: 'p2',
          kind: 'exercise-table',
          prompt: '표를 완성하세요.',
          payload: {
            headers: ['이름', '장소', '시간'],
            rows: [
              {
                rowId: 'ts-r1',
                cells: [
                  { kind: 'static', text: '민수' },
                  { kind: 'input', itemId: 'ts-t1', acceptedAnswers: ['도서관'] },
                  { kind: 'input', itemId: 'ts-t2', acceptedAnswers: ['세 시'] },
                ],
              },
              {
                rowId: 'ts-r2',
                cells: [
                  { kind: 'static', text: '지영' },
                  { kind: 'input', itemId: 'ts-t3', acceptedAnswers: ['공원'] },
                  { kind: 'static', text: '오후' },
                ],
              },
            ],
          },
        },
      ],
    },
  }
}

function tablePart(block: SetBlock): TablePart {
  const part = block.payload.parts[1]!
  if (part.kind !== 'exercise-table') throw new Error('fixture')
  return part
}

function docOf(...blocks: EbookBlock[]): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-4',
    pages: [{ pageId: 'p-152', pageOrder: 1, pageLabel: '152', pageKind: 'exercise', blocks }],
  }
}

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key) => key,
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
    ...overrides,
  }
}

describe('S1 exercise-set table part: schema', () => {
  it('accepts a table part next to another part and inside a chapter', () => {
    expect(ebookBlockSchema.safeParse(tableSet()).success).toBe(true)
    expect(ebookChapterDocumentSchema.safeParse(docOf(tableSet())).success).toBe(true)
  })

  it('refuses a prompt, audio or picture in the table payload and a colon in a cell id', () => {
    for (const field of ['prompt', 'audioCue', 'assetId'] as const) {
      const block = tableSet() as unknown as { payload: { parts: Array<{ payload: Record<string, unknown> }> } }
      block.payload.parts[1]!.payload[field] = field === 'audioCue' ? { cueId: 'x-cue', trackKey: 'cd1-track-36' } : 'x'
      expect(ebookBlockSchema.safeParse(block).success, field).toBe(false)
    }
    const colon = tableSet()
    const cell = tablePart(colon).payload.rows[0]!.cells[1]!
    if (cell.kind !== 'input') throw new Error('fixture')
    cell.itemId = 'ts:t1'
    expect(ebookBlockSchema.safeParse(colon).success).toBe(false)
  })

  it('keeps cell and row ids unique in the chapter', () => {
    const repeatedItem = tableSet()
    const cell = tablePart(repeatedItem).payload.rows[0]!.cells[1]!
    if (cell.kind !== 'input') throw new Error('fixture')
    cell.itemId = 'ts-c1'
    expect(ebookChapterDocumentSchema.safeParse(docOf(repeatedItem)).success).toBe(false)

    const other: EbookBlock = {
      kind: 'exercise-table',
      blockId: 'plain-table',
      exerciseVersion: 1,
      payload: { headers: ['가'], rows: [{ rowId: 'ts-r1', cells: [{ kind: 'static', text: '가' }] }] },
    }
    expect(ebookChapterDocumentSchema.safeParse(docOf(tableSet(), other)).success).toBe(false)
  })

  it('turns the whole set into a placeholder on a client whose part union does not know the kind', () => {
    const future = tableSet() as unknown as { payload: { parts: Array<Record<string, unknown>> } }
    future.payload.parts[1]!.kind = 'exercise-table-next'
    const migrated = migrateEbookDocument(docOf(future as unknown as EbookBlock), { tolerateUnknownBlocks: true })
    if (!migrated.ok) throw new Error('migration failed')
    expect(migrated.document.pages[0]!.blocks.map((block) => block.kind)).toEqual(['custom'])
  })
})

describe('S1 exercise-set table part: grading, guards and keys', () => {
  it('lists and grades table cells with the other parts', () => {
    expect(exerciseSetPartAnswerIds(tablePart(tableSet()))).toEqual(['ts-t1', 'ts-t2', 'ts-t3'])
    const grade = gradeExerciseBlock(tableSet(), {
      'ts-c1': { kind: 'choice', optionIds: ['ts-c1-a'] },
      'ts-t1': { kind: 'text', value: '도서관' },
      'ts-t2': { kind: 'text', value: '네 시' },
    })
    expect(grade.items.map((item) => [item.itemId, item.status])).toEqual([
      ['ts-c1', 'correct'],
      ['ts-t1', 'correct'],
      ['ts-t2', 'incorrect'],
      ['ts-t3', 'unanswered'],
    ])
    expect(extractGradableItems(tableSet()).map((item) => [item.itemId, item.autoGraded])).toEqual([
      ['ts-c1', true],
      ['ts-t1', true],
      ['ts-t2', true],
      ['ts-t3', true],
    ])
  })

  it('marks table cells unavailable when the shared track is missing', () => {
    const grade = gradeExerciseBlock(tableSet(), {}, { availableTrackKeys: new Set() })
    expect(grade.unavailableMediaCount).toBe(4)
  })

  it('runs the language guard and the numbering guard on the table part', () => {
    const localized = tableSet()
    const cell = tablePart(localized).payload.rows[1]!.cells[2]!
    if (cell.kind !== 'static') throw new Error('fixture')
    cell.text = 'buổi chiều'
    expect(findUnexpectedLocalizedText(docOf(localized)).map((issue) => issue.path)).toEqual([
      'pages[0].blocks[0].payload.parts[1].payload.rows[1].cells[2].text',
    ])

    const numbered = tableSet()
    numbered.payload.parts[1]!.prompt = '(2) 표를 완성하세요.'
    expect(findDuplicateItemIndexIssues(docOf(numbered)).map((issue) => issue.path)).toEqual([
      'pages[0].blocks[0].payload.parts[1].prompt',
    ])
  })

  it('gives the table part a part prompt key and the set prompt key', () => {
    const keys = extractTranslationKeys(docOf(tableSet()))
    expect(keys).toEqual(expect.arrayContaining([translationKey.prompt('ts'), translationKey.partPrompt('ts', 'p2'), 'item:ts-t1']))
  })
})

describe('S1 exercise-set table part: semantic fingerprints', () => {
  it('asks for a new version when a table answer, a table cell or the part kind changes', () => {
    const before = docOf(tableSet())

    const reanswered = tableSet()
    const cell = tablePart(reanswered).payload.rows[0]!.cells[1]!
    if (cell.kind !== 'input') throw new Error('fixture')
    cell.acceptedAnswers = ['학교']
    expect(diffExerciseSemantics(before, docOf(reanswered)).map((v) => [v.itemId, v.reason])).toEqual([['ts-t1', 'answers_changed']])

    const added = tableSet()
    tablePart(added).payload.rows[1]!.cells[2] = { kind: 'input', itemId: 'ts-t4', acceptedAnswers: ['오후'] }
    expect(diffExerciseSemantics(before, docOf(added)).map((v) => v.itemId)).toEqual(['ts-t4'])

    const bumped = tableSet()
    tablePart(bumped).payload.rows[1]!.cells[2] = { kind: 'input', itemId: 'ts-t4', acceptedAnswers: ['오후'] }
    bumped.exerciseVersion = 2
    expect(diffExerciseSemantics(before, docOf(bumped))).toEqual([])
  })

  it('keeps the version when only static text of the table changes', () => {
    const reworded = tableSet()
    tablePart(reworded).payload.rows[1]!.cells[0] = { kind: 'static', text: '지영 씨' }
    tablePart(reworded).payload.headers[0] = '사람'
    expect(diffExerciseSemantics(docOf(tableSet()), docOf(reworded))).toEqual([])
  })
})

describe('S1 exercise-set table part: renderer', () => {
  it('draws the table inside its numbered part and saves answers under the set block id', () => {
    const onAnswerChange = vi.fn()
    const host = makeHost({
      onAnswerChange,
      answers: { 'ts:ts-t1': { value: { kind: 'text', value: '도서관' }, exerciseVersion: 1, checked: false } },
    })
    const { container, getByText } = render(<EbookChapterRenderer document={docOf(tableSet())} host={host} />)
    const part = container.querySelector('[data-exercise-part="p2"]')!
    expect(part.querySelector('table')).not.toBeNull()
    expect(part.querySelector('[role="region"]')?.getAttribute('aria-label')).toBe('듣고 답하세요. (2)')
    const inputs = [...part.querySelectorAll('input')]
    expect(inputs).toHaveLength(3)
    expect(inputs[0]!.value).toBe('도서관')
    fireEvent.change(inputs[1]!, { target: { value: '세 시' } })
    expect(onAnswerChange).toHaveBeenCalledWith({ blockId: 'ts', itemId: 'ts-t2', exerciseVersion: 1 }, { kind: 'text', value: '세 시' })
    expect((getByText('ebook.exercise.check') as HTMLButtonElement).disabled).toBe(false)
    expect(container.querySelectorAll('[data-exercise-footer]')).toHaveLength(1)
  })

  it('shows the grade of checked table cells', () => {
    const host = makeHost({
      answers: {
        'ts:ts-t1': { value: { kind: 'text', value: '도서관' }, exerciseVersion: 1, checked: true },
        'ts:ts-t2': { value: { kind: 'text', value: '네 시' }, exerciseVersion: 1, checked: true },
      },
    })
    const { container } = render(<EbookChapterRenderer document={docOf(tableSet())} host={host} />)
    const statuses = [...container.querySelectorAll('[data-exercise-part="p2"] td[data-grade-status]')].map((td) => td.getAttribute('data-grade-status'))
    expect(statuses).toEqual(['correct', 'incorrect'])
  })
})
