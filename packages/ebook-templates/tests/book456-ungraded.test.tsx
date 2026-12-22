import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  EXERCISE_TABLE_CHECKED,
  diffExerciseSemantics,
  ebookBlockSchema,
  ebookChapterDocumentSchema,
  extractGradableItems,
  gradeExerciseBlock,
  migrateEbookDocument,
  type EbookBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'

afterEach(cleanup)

type ChoiceBlock = Extract<EbookBlock, { kind: 'exercise-choice' }>
type TableBlock = Extract<EbookBlock, { kind: 'exercise-table' }>
type FillBlock = Extract<EbookBlock, { kind: 'exercise-fill' }>

function surveyChoice(): ChoiceBlock {
  return {
    kind: 'exercise-choice',
    blockId: 'sv',
    exerciseVersion: 1,
    payload: {
      prompt: '여러분의 생각은 어떻습니까?',
      items: [
        {
          itemId: 'sv-1',
          prompt: '주말에 운동을 해요?',
          ungraded: true,
          options: [
            { optionId: 'sv-1-y', label: '네' },
            { optionId: 'sv-1-n', label: '아니요' },
          ],
        },
        {
          itemId: 'sv-2',
          prompt: '한국의 수도는?',
          options: [
            { optionId: 'sv-2-a', label: '서울' },
            { optionId: 'sv-2-b', label: '부산' },
          ],
          correctOptionIds: ['sv-2-a'],
        },
      ],
    },
  }
}

function checkTable(): TableBlock {
  return {
    kind: 'exercise-table',
    blockId: 'ct',
    exerciseVersion: 1,
    payload: {
      prompt: '찬성과 반대를 표시하세요.',
      headers: ['의견', '찬성', '반대', '이유'],
      rows: [
        {
          rowId: 'ct-r1',
          cells: [
            { kind: 'static', text: '교복을 입어야 한다' },
            { kind: 'check', itemId: 'ct-1-yes', exclusiveGroup: 'side' },
            { kind: 'check', itemId: 'ct-1-no', exclusiveGroup: 'side' },
            { kind: 'input', itemId: 'ct-1-why' },
          ],
        },
        {
          rowId: 'ct-r2',
          cells: [
            { kind: 'static', text: '숙제가 많아야 한다' },
            { kind: 'check', itemId: 'ct-2-yes', exclusiveGroup: 'side' },
            { kind: 'check', itemId: 'ct-2-no', exclusiveGroup: 'side' },
            { kind: 'check', itemId: 'ct-2-note' },
          ],
        },
      ],
    },
  }
}

function openFill(): FillBlock {
  return {
    kind: 'exercise-fill',
    blockId: 'of',
    exerciseVersion: 1,
    payload: {
      prompt: '빈칸을 채워 글을 완성하세요.',
      items: [
        {
          itemId: 'of-1',
          segments: [
            { kind: 'text', text: '저는 주말에 ' },
            { kind: 'blank', blankId: 'of-1-b', open: true, sampleAnswer: '친구와 공원에 갑니다' },
            { kind: 'text', text: '.' },
          ],
        },
        {
          itemId: 'of-2',
          segments: [
            { kind: 'text', text: '학교' },
            { kind: 'blank', blankId: 'of-2-b', acceptedAnswers: ['에서'] },
            { kind: 'text', text: ' 공부해요.' },
          ],
        },
      ],
    },
  }
}

function docOf(...blocks: EbookBlock[]): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-5',
    pages: [{ pageId: 'p-60', pageOrder: 1, pageLabel: '60', pageKind: 'exercise', blocks }],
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

function placeholderKinds(block: unknown): string[] {
  const migrated = migrateEbookDocument(docOf(block as EbookBlock), { tolerateUnknownBlocks: true })
  if (!migrated.ok) throw new Error('migration failed')
  return migrated.document.pages[0]!.blocks.map((b) => b.kind)
}

describe('S2 ungraded choice item', () => {
  it('accepts an ungraded item without correctOptionIds and refuses the other combinations', () => {
    expect(ebookBlockSchema.safeParse(surveyChoice()).success).toBe(true)

    const withAnswer = surveyChoice()
    withAnswer.payload.items![0]!.correctOptionIds = ['sv-1-y']
    expect(ebookBlockSchema.safeParse(withAnswer).success).toBe(false)

    const gradedWithoutAnswer = surveyChoice()
    delete gradedWithoutAnswer.payload.items![1]!.correctOptionIds
    expect(ebookBlockSchema.safeParse(gradedWithoutAnswer).success).toBe(false)

    const multipleSurvey = surveyChoice()
    multipleSurvey.payload.items![0]!.multiple = true
    expect(ebookBlockSchema.safeParse(multipleSurvey).success).toBe(true)
  })

  it('becomes a placeholder on a client that drops the unknown ungraded field', () => {
    const oldClientView = surveyChoice() as unknown as { payload: { items: Array<Record<string, unknown>> } }
    delete oldClientView.payload.items[0]!.ungraded
    expect(ebookBlockSchema.safeParse(oldClientView).success).toBe(false)
    expect(placeholderKinds(oldClientView)).toEqual(['custom'])
  })

  it('never grades the ungraded item and grades the others', () => {
    const answered = gradeExerciseBlock(surveyChoice(), {
      'sv-1': { kind: 'choice', optionIds: ['sv-1-n'] },
      'sv-2': { kind: 'choice', optionIds: ['sv-2-a'] },
    })
    expect(answered.items.map((item) => [item.itemId, item.status])).toEqual([
      ['sv-1', 'draft'],
      ['sv-2', 'correct'],
    ])
    expect([answered.correctCount, answered.gradableCount]).toEqual([1, 1])
    expect(gradeExerciseBlock(surveyChoice(), {}).items.map((item) => [item.itemId, item.status])).toEqual([['sv-2', 'unanswered']])
    expect(gradeExerciseBlock(surveyChoice(), {}, { availableMediaAssetIds: new Set() }).gradableCount).toBe(1)
    expect(extractGradableItems(surveyChoice()).map((item) => [item.itemId, item.autoGraded, item.referenceAnswer])).toEqual([
      ['sv-1', false, null],
      ['sv-2', true, { kind: 'choice', optionIds: ['sv-2-a'] }],
    ])
  })

  it('asks for a new version when an item becomes ungraded or graded', () => {
    const changed = surveyChoice()
    delete changed.payload.items![1]!.correctOptionIds
    changed.payload.items![1]!.ungraded = true
    expect(diffExerciseSemantics(docOf(surveyChoice()), docOf(changed)).map((v) => [v.itemId, v.reason])).toEqual([['sv-2', 'answers_changed']])
    const reworded = surveyChoice()
    reworded.payload.items![0]!.prompt = '주말에 보통 운동을 해요?'
    expect(diffExerciseSemantics(docOf(surveyChoice()), docOf(reworded))).toEqual([])
  })

  it('shows no grade badge for an ungraded item and keeps Check off when only it is answered', () => {
    const answered = makeHost({ answers: { 'sv:sv-1': { value: { kind: 'choice', optionIds: ['sv-1-y'] }, exerciseVersion: 1, checked: false } } })
    const first = render(<EbookChapterRenderer document={docOf(surveyChoice())} host={answered} />)
    expect((first.getByText('ebook.exercise.check') as HTMLButtonElement).getAttribute('aria-disabled')).toBe('true')
    first.unmount()

    const checked = makeHost({ answers: { 'sv:sv-1': { value: { kind: 'choice', optionIds: ['sv-1-y'] }, exerciseVersion: 1, checked: true } } })
    const { container } = render(<EbookChapterRenderer document={docOf(surveyChoice())} host={checked} />)
    expect(container.querySelector('[data-grade-badge]')).toBeNull()
    expect(container.querySelector('[aria-pressed="true"]')?.textContent).toBe('네')
  })
})

describe('S2 check cell of exercise-table', () => {
  it('accepts check cells with and without an exclusive group and refuses bad ids', () => {
    expect(ebookBlockSchema.safeParse(checkTable()).success).toBe(true)
    expect(ebookChapterDocumentSchema.safeParse(docOf(checkTable())).success).toBe(true)

    const colon = checkTable()
    colon.payload.rows[0]!.cells[1] = { kind: 'check', itemId: 'ct:1' }
    expect(ebookBlockSchema.safeParse(colon).success).toBe(false)

    const emptyGroup = checkTable()
    emptyGroup.payload.rows[0]!.cells[1] = { kind: 'check', itemId: 'ct-1-yes', exclusiveGroup: ' ' }
    expect(ebookBlockSchema.safeParse(emptyGroup).success).toBe(false)

    const repeated = checkTable()
    repeated.payload.rows[1]!.cells[3] = { kind: 'check', itemId: 'ct-1-yes' }
    expect(ebookChapterDocumentSchema.safeParse(docOf(repeated)).success).toBe(false)
  })

  it('turns the table into a placeholder on a client that does not know the cell kind', () => {
    const future = checkTable() as unknown as { payload: { rows: Array<{ cells: Array<Record<string, unknown>> }> } }
    future.payload.rows[0]!.cells[1]!.kind = 'check-next'
    expect(placeholderKinds(future)).toEqual(['custom'])
  })

  it('stores ticked cells as draft and leaves unticked cells out of the score', () => {
    const grade = gradeExerciseBlock(checkTable(), {
      'ct-1-yes': { kind: 'choice', optionIds: [EXERCISE_TABLE_CHECKED] },
      'ct-1-no': { kind: 'choice', optionIds: [] },
    })
    expect(grade.items.map((item) => [item.itemId, item.status])).toEqual([['ct-1-yes', 'draft']])
    expect(grade.gradableCount).toBe(0)
    expect(grade.correctCount).toBe(0)
    expect(extractGradableItems(checkTable()).filter((item) => item.answerKind === 'choice').map((item) => [item.itemId, item.autoGraded])).toEqual([
      ['ct-1-yes', false],
      ['ct-1-no', false],
      ['ct-2-yes', false],
      ['ct-2-no', false],
      ['ct-2-note', false],
    ])
  })

  it('asks for a new version when a check cell is added, regrouped or replaces an input', () => {
    const before = docOf(checkTable())
    const regrouped = checkTable()
    regrouped.payload.rows[1]!.cells[3] = { kind: 'check', itemId: 'ct-2-note', exclusiveGroup: 'side' }
    expect(diffExerciseSemantics(before, docOf(regrouped)).map((v) => v.itemId)).toEqual(['ct-2-note'])

    const swapped = checkTable()
    swapped.payload.rows[0]!.cells[3] = { kind: 'check', itemId: 'ct-1-why' }
    expect(diffExerciseSemantics(before, docOf(swapped)).map((v) => v.itemId)).toEqual(['ct-1-why'])

    const added = checkTable()
    added.payload.rows[1]!.cells[0] = { kind: 'check', itemId: 'ct-2-extra' }
    expect(diffExerciseSemantics(before, docOf(added)).map((v) => v.itemId)).toEqual(['ct-2-extra'])
  })

  it('draws toggle cells, restores ticks and keeps one tick per exclusive group in a row', () => {
    const onAnswerChange = vi.fn()
    const host = makeHost({
      onAnswerChange,
      answers: { 'ct:ct-1-yes': { value: { kind: 'choice', optionIds: [EXERCISE_TABLE_CHECKED] }, exerciseVersion: 1, checked: false } },
    })
    const { container } = render(<EbookChapterRenderer document={docOf(checkTable())} host={host} />)
    const toggles = [...container.querySelectorAll('[data-table-check]')]
    expect(toggles.map((el) => el.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'false', 'false', 'false'])
    expect(toggles[0]!.getAttribute('aria-label')).toBe('교복을 입어야 한다 찬성')

    fireEvent.click(toggles[1]!)
    expect(onAnswerChange.mock.calls).toEqual([
      [{ blockId: 'ct', itemId: 'ct-1-yes', exerciseVersion: 1 }, { kind: 'choice', optionIds: [] }],
      [{ blockId: 'ct', itemId: 'ct-1-no', exerciseVersion: 1 }, { kind: 'choice', optionIds: [EXERCISE_TABLE_CHECKED] }],
    ])
    onAnswerChange.mockClear()
    fireEvent.click(toggles[0]!)
    expect(onAnswerChange.mock.calls).toEqual([[{ blockId: 'ct', itemId: 'ct-1-yes', exerciseVersion: 1 }, { kind: 'choice', optionIds: [] }]])
    onAnswerChange.mockClear()
    fireEvent.click(toggles[4]!)
    expect(onAnswerChange.mock.calls).toEqual([[{ blockId: 'ct', itemId: 'ct-2-note', exerciseVersion: 1 }, { kind: 'choice', optionIds: [EXERCISE_TABLE_CHECKED] }]])
    expect(container.textContent).not.toContain('ebook.exercise.check')
    expect(container.querySelector('[data-grade-badge]')).toBeNull()
  })
})

describe('S3 open blank of exercise-fill', () => {
  it('accepts an open blank without answers and refuses the other combinations', () => {
    expect(ebookBlockSchema.safeParse(openFill()).success).toBe(true)

    const openWithAnswers = openFill() as unknown as { payload: { items: Array<{ segments: Array<Record<string, unknown>> }> } }
    openWithAnswers.payload.items[0]!.segments[1]!.acceptedAnswers = ['공원에 갑니다']
    expect(ebookBlockSchema.safeParse(openWithAnswers).success).toBe(false)

    const sampleOnClosed = openFill() as unknown as { payload: { items: Array<{ segments: Array<Record<string, unknown>> }> } }
    sampleOnClosed.payload.items[1]!.segments[1]!.sampleAnswer = '에서'
    expect(ebookBlockSchema.safeParse(sampleOnClosed).success).toBe(false)

    const closedWithoutAnswers = openFill() as unknown as { payload: { items: Array<{ segments: Array<Record<string, unknown>> }> } }
    delete closedWithoutAnswers.payload.items[1]!.segments[1]!.acceptedAnswers
    expect(ebookBlockSchema.safeParse(closedWithoutAnswers).success).toBe(false)

    const noSample = openFill() as unknown as { payload: { items: Array<{ segments: Array<Record<string, unknown>> }> } }
    delete noSample.payload.items[0]!.segments[1]!.sampleAnswer
    expect(ebookBlockSchema.safeParse(noSample).success).toBe(true)
  })

  it('becomes a placeholder on a client that drops open and sampleAnswer', () => {
    const oldClientView = openFill() as unknown as { payload: { items: Array<{ segments: Array<Record<string, unknown>> }> } }
    delete oldClientView.payload.items[0]!.segments[1]!.open
    delete oldClientView.payload.items[0]!.segments[1]!.sampleAnswer
    expect(placeholderKinds(oldClientView)).toEqual(['custom'])
  })

  it('never grades the open blank and offers its sample as reference', () => {
    const grade = gradeExerciseBlock(openFill(), {
      'of-1-b': { kind: 'text', value: '집에서 쉽니다' },
      'of-2-b': { kind: 'text', value: '에서' },
    })
    expect(grade.items.map((item) => [item.itemId, item.status])).toEqual([
      ['of-1-b', 'draft'],
      ['of-2-b', 'correct'],
    ])
    expect(gradeExerciseBlock(openFill(), {}).items.map((item) => [item.itemId, item.status])).toEqual([['of-2-b', 'unanswered']])
    expect(extractGradableItems(openFill()).map((item) => [item.itemId, item.autoGraded, item.referenceAnswer])).toEqual([
      ['of-1-b', false, { kind: 'text', value: '친구와 공원에 갑니다' }],
      ['of-2-b', true, { kind: 'text', value: '에서' }],
    ])
  })

  it('asks for a new version when a blank opens or closes but not when the sample changes', () => {
    const closed = openFill() as unknown as { payload: { items: Array<{ segments: Array<Record<string, unknown>> }> } }
    const segment = closed.payload.items[0]!.segments[1]!
    delete segment.open
    delete segment.sampleAnswer
    segment.acceptedAnswers = ['공원에 갑니다']
    expect(diffExerciseSemantics(docOf(openFill()), docOf(closed as unknown as EbookBlock)).map((v) => [v.itemId, v.reason])).toEqual([
      ['of-1-b', 'answers_changed'],
    ])
    const resampled = openFill() as unknown as { payload: { items: Array<{ segments: Array<Record<string, unknown>> }> } }
    resampled.payload.items[0]!.segments[1]!.sampleAnswer = '도서관에 갑니다'
    expect(diffExerciseSemantics(docOf(openFill()), docOf(resampled as unknown as EbookBlock))).toEqual([])
  })

  it('enables Check for an answered open blank and reveals the sample only after it is checked', () => {
    const onCheckBlock = vi.fn()
    const unchecked = makeHost({
      onCheckBlock,
      answers: { 'of:of-1-b': { value: { kind: 'text', value: '집에서 쉽니다' }, exerciseVersion: 1, checked: false } },
    })
    const first = render(<EbookChapterRenderer document={docOf(openFill())} host={unchecked} />)
    expect(first.container.textContent).not.toContain('ebook.drill.showSample')
    const check = first.getByText('ebook.exercise.check') as HTMLButtonElement
    expect(check.disabled).toBe(false)
    fireEvent.click(check)
    expect(onCheckBlock).toHaveBeenCalledWith({ blockId: 'of', exerciseVersion: 1 })
    first.unmount()

    const checked = makeHost({
      answers: { 'of:of-1-b': { value: { kind: 'text', value: '집에서 쉽니다' }, exerciseVersion: 1, checked: true } },
    })
    const { container, getByText } = render(<EbookChapterRenderer document={docOf(openFill())} host={checked} />)
    expect(container.querySelector('[data-grade-badge]')).toBeNull()
    expect(container.textContent).not.toContain('친구와 공원에 갑니다')
    fireEvent.click(getByText('ebook.drill.showSample'))
    expect(container.querySelector('[data-drill-sample="of-1-b"]')?.textContent).toContain('친구와 공원에 갑니다')
  })

  it('reveals the sample of an open blank inside an exercise-set after checking', () => {
    const set: EbookBlock = {
      kind: 'exercise-set',
      blockId: 'os',
      exerciseVersion: 1,
      payload: {
        prompt: '읽고 쓰세요.',
        parts: [
          { partId: 'p1', kind: 'exercise-fill', payload: { items: openFill().payload.items!.slice(0, 1) } },
          { partId: 'p2', kind: 'exercise-write', payload: { items: [{ itemId: 'os-w1' }] } },
        ],
      },
    }
    expect(ebookBlockSchema.safeParse(set).success).toBe(true)
    const unchecked = makeHost({ answers: { 'os:of-1-b': { value: { kind: 'text', value: '쉽니다' }, exerciseVersion: 1, checked: false } } })
    const first = render(<EbookChapterRenderer document={docOf(set)} host={unchecked} />)
    expect((first.getByText('ebook.exercise.check') as HTMLButtonElement).disabled).toBe(false)
    first.unmount()
    const checked = makeHost({ answers: { 'os:of-1-b': { value: { kind: 'text', value: '쉽니다' }, exerciseVersion: 1, checked: true } } })
    const { container } = render(<EbookChapterRenderer document={docOf(set)} host={checked} />)
    expect(container.textContent).toContain('ebook.drill.showSample')
    expect(container.textContent).not.toContain('ebook.grade.draft')
  })
})

describe('score denominator leaves out unanswered items that are never graded', () => {
  function mixedChoice(): ChoiceBlock {
    const block = surveyChoice()
    block.payload.items = [
      block.payload.items![1]!,
      {
        itemId: 'sv-3',
        prompt: '일본의 수도는?',
        options: [
          { optionId: 'sv-3-a', label: '도쿄' },
          { optionId: 'sv-3-b', label: '오사카' },
        ],
        correctOptionIds: ['sv-3-a'],
      },
      block.payload.items![0]!,
    ]
    return block
  }

  const correctChoices = {
    'sv-2': { kind: 'choice', optionIds: ['sv-2-a'] },
    'sv-3': { kind: 'choice', optionIds: ['sv-3-a'] },
  } as const

  it('counts two graded choice items when the survey item is left empty', () => {
    const grade = gradeExerciseBlock(mixedChoice(), correctChoices)
    expect([grade.correctCount, grade.gradableCount]).toEqual([2, 2])
    expect(grade.items.map((item) => item.itemId)).toEqual(['sv-2', 'sv-3'])
  })

  it('leaves an empty open blank out of the fill score', () => {
    const grade = gradeExerciseBlock(openFill(), { 'of-2-b': { kind: 'text', value: '에서' } })
    expect([grade.correctCount, grade.gradableCount]).toEqual([1, 1])
    expect(grade.items.map((item) => [item.itemId, item.status])).toEqual([['of-2-b', 'correct']])
  })

  it('leaves empty survey items, open blanks, write items and free table inputs out of a set score', () => {
    const set: EbookBlock = {
      kind: 'exercise-set',
      blockId: 'ms',
      exerciseVersion: 1,
      payload: {
        prompt: '읽고 답하세요.',
        parts: [
          { partId: 'p1', kind: 'exercise-choice', payload: { items: mixedChoice().payload.items! } },
          { partId: 'p2', kind: 'exercise-fill', payload: { items: openFill().payload.items! } },
          { partId: 'p3', kind: 'exercise-write', payload: { items: [{ itemId: 'ms-w1' }] } },
        ],
      },
    }
    expect(ebookBlockSchema.safeParse(set).success).toBe(true)
    const grade = gradeExerciseBlock(set, { ...correctChoices, 'of-2-b': { kind: 'text', value: '에서' } })
    expect([grade.correctCount, grade.gradableCount]).toEqual([3, 3])
    const table = gradeExerciseBlock(checkTable(), {})
    expect(table.gradableCount).toBe(0)
  })

  it('still counts an empty graded item as unanswered', () => {
    const grade = gradeExerciseBlock(mixedChoice(), { 'sv-2': { kind: 'choice', optionIds: ['sv-2-a'] } })
    expect([grade.correctCount, grade.gradableCount]).toEqual([1, 2])
    expect(grade.items.find((item) => item.itemId === 'sv-3')?.status).toBe('unanswered')
  })

  it('shows a full score in the block footer when only the survey item is empty', () => {
    const answers = Object.fromEntries(
      Object.entries(correctChoices).map(([itemId, value]) => [`sv:${itemId}`, { value, exerciseVersion: 1, checked: true }]),
    )
    const host = makeHost({ answers, t: (key, values) => (values ? `${key}:${JSON.stringify(values)}` : key) })
    const { container } = render(<EbookChapterRenderer document={docOf(mixedChoice())} host={host} />)
    expect(container.textContent).toContain('ebook.exercise.score:{"correct":2,"total":2}')
  })
})

describe('check cells in grouped rows and locked exclusive groups', () => {
  function mealTable(): TableBlock {
    const row = (rowId: string, meal: string) => ({
      rowId,
      group: 'meal',
      cells: [
        { kind: 'static' as const, text: '식사' },
        { kind: 'static' as const, text: meal },
        { kind: 'check' as const, itemId: `${rowId}-yes`, exclusiveGroup: 'yn' },
        { kind: 'check' as const, itemId: `${rowId}-no`, exclusiveGroup: 'yn' },
      ],
    })
    return {
      kind: 'exercise-table',
      blockId: 'mt',
      exerciseVersion: 1,
      payload: { prompt: '표시하세요.', headers: ['식사', '때', '예', '아니요'], rows: [row('mt-1', '아침'), row('mt-2', '점심')] },
    }
  }

  it('names each check cell with every static cell of its row, so grouped rows differ', () => {
    expect(ebookBlockSchema.safeParse(mealTable()).success).toBe(true)
    const { container } = render(<EbookChapterRenderer document={docOf(mealTable())} host={makeHost()} />)
    const names = [...container.querySelectorAll('[data-table-check]')].map((el) => el.getAttribute('aria-label'))
    expect(names).toEqual(['식사 아침 예', '식사 아침 아니요', '식사 점심 예', '식사 점심 아니요'])
  })

  it('does not untick a locked cell of the same exclusive group', () => {
    const graded = checkTable()
    graded.payload.rows[0]!.cells[3] = { kind: 'input', itemId: 'ct-1-why', acceptedAnswers: ['자유'] }
    const onAnswerChange = vi.fn()
    const host = makeHost({
      onAnswerChange,
      answers: { 'ct:ct-1-yes': { value: { kind: 'choice', optionIds: [EXERCISE_TABLE_CHECKED] }, exerciseVersion: 1, checked: true } },
    })
    const { container } = render(<EbookChapterRenderer document={docOf(graded)} host={host} />)
    const toggles = [...container.querySelectorAll('[data-table-check]')] as HTMLButtonElement[]
    expect(toggles.map((el) => el.disabled)).toEqual([true, true, false, false, false])
    fireEvent.click(toggles[1]!)
    expect(onAnswerChange).not.toHaveBeenCalled()
    fireEvent.click(toggles[3]!)
    expect(onAnswerChange.mock.calls).toEqual([[{ blockId: 'ct', itemId: 'ct-2-no', exerciseVersion: 1 }, { kind: 'choice', optionIds: [EXERCISE_TABLE_CHECKED] }]])
  })
})
