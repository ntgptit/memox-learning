import { describe, expect, it } from 'vitest'

import { SAMPLE_CHAPTER_DOC } from '../fixtures/sample-chapter.ts'
import {
  checkNoReusedDeletedIds,
  diffExerciseSemantics,
  gradeExerciseBlock,
  normalizeAnswerText,
  type EbookChapterDocument,
  type EbookExerciseBlock,
} from '../src/core/schema/index.ts'

function findExercise<K extends EbookExerciseBlock['kind']>(kind: K): Extract<EbookExerciseBlock, { kind: K }> {
  for (const page of SAMPLE_CHAPTER_DOC.pages) {
    for (const block of page.blocks) {
      if (block.kind === kind) return block as Extract<EbookExerciseBlock, { kind: K }>
    }
  }
  throw new Error(`Missing fixture block ${kind}`)
}

describe('exerciseVersion semantic diff & deleted-ID reuse guard (EB6)', () => {
  it('allows typo fixes without incrementing exerciseVersion, but blocks semantic answer/option/block-move edits', () => {
    const typoOnly = structuredClone(SAMPLE_CHAPTER_DOC)
    const fillTypo = typoOnly.pages[1]!.blocks.find((b) => b.blockId === 'b-fill-1')
    if (fillTypo?.kind === 'exercise-fill') fillTypo.payload.prompt = 'Complete the greeting sentence.'
    expect(diffExerciseSemantics(SAMPLE_CHAPTER_DOC, typoOnly)).toEqual([])

    const changedAnswer = structuredClone(SAMPLE_CHAPTER_DOC)
    const fillChanged = changedAnswer.pages[1]!.blocks.find((b) => b.blockId === 'b-fill-1')
    if (fillChanged?.kind === 'exercise-fill') fillChanged.payload.items![0]!.acceptedAnswers = ['선생님']
    const violations = diffExerciseSemantics(SAMPLE_CHAPTER_DOC, changedAnswer)
    expect(violations).toEqual([
      { blockId: 'b-fill-1', itemId: 'ex-fill-1', previousVersion: 1, nextVersion: 1, reason: 'answers_changed' },
    ])

    if (fillChanged?.kind === 'exercise-fill') fillChanged.exerciseVersion = 2
    expect(diffExerciseSemantics(SAMPLE_CHAPTER_DOC, changedAnswer)).toEqual([])
  })

  it('flags any attempt to reuse a previously deleted ID', () => {
    const deleted = new Set(['b-fill-1', 'v-student', 'never-used'])
    expect(checkNoReusedDeletedIds(deleted, SAMPLE_CHAPTER_DOC)).toEqual(['b-fill-1', 'v-student'])
  })
})

describe('pure local grading engine with missing-media protection', () => {
  it('normalizes Unicode NFC, whitespace, and punctuation consistently', () => {
    const nfdKorean = '학생'.normalize('NFD')
    expect(normalizeAnswerText(`  ${nfdKorean}!!  `)).toBe('학생')
    expect(normalizeAnswerText('Hello,   World!', { caseSensitive: false, ignorePunctuation: true })).toBe('hello world')
  })

  it('grades fill, choice, match, order, and keeps write items as draft', () => {
    const fill = findExercise('exercise-fill')
    expect(gradeExerciseBlock(fill, { 'ex-fill-1': { kind: 'text', value: '  대학생. ' } })).toMatchObject({
      gradableCount: 1,
      correctCount: 1,
      unavailableMediaCount: 0,
      items: [{ itemId: 'ex-fill-1', status: 'correct' }],
    })

    const choice = findExercise('exercise-choice')
    expect(gradeExerciseBlock(choice, { 'ex-choice-1': { kind: 'choice', optionIds: ['opt-2'] } })).toMatchObject({
      correctCount: 0,
      items: [{ itemId: 'ex-choice-1', status: 'incorrect' }],
    })

    const match = findExercise('exercise-match')
    expect(
      gradeExerciseBlock(match, {
        'ex-match-1': { kind: 'match', optionId: 'mopt-1' },
        'ex-match-2': { kind: 'match', optionId: 'mopt-2' },
      }),
    ).toMatchObject({ gradableCount: 2, correctCount: 2 })

    const order = findExercise('exercise-order')
    expect(gradeExerciseBlock(order, { 'ex-order-1': { kind: 'order', optionIds: ['tok-1', 'tok-2', 'tok-3'] } })).toMatchObject({
      gradableCount: 1,
      correctCount: 1,
    })

    const write = findExercise('exercise-write')
    expect(gradeExerciseBlock(write, { 'ex-write-1': { kind: 'text', value: '저는 민수예요.' } })).toMatchObject({
      gradableCount: 0,
      correctCount: 0,
      items: [{ itemId: 'ex-write-1', status: 'draft' }],
    })
  })

  it('never marks an audio/image-dependent exercise item wrong when its media asset is unavailable offline', () => {
    const fill = findExercise('exercise-fill')
    const result = gradeExerciseBlock(
      fill,
      { 'ex-fill-1': { kind: 'text', value: 'wrong-answer' } },
      { availableMediaAssetIds: new Set<string>() },
    )
    expect(result).toMatchObject({
      gradableCount: 0,
      correctCount: 0,
      unavailableMediaCount: 1,
      items: [{ itemId: 'ex-fill-1', status: 'unavailable_media' }],
    })
  })

  it('protects trackKey-backed exercises via availableTrackKeys and grades multi-blank segments per blankId', () => {
    const multiFill: EbookExerciseBlock = {
      blockId: 'b-track09',
      kind: 'exercise-fill',
      exerciseVersion: 1,
      payload: {
        audioCue: { cueId: 'c-t09', trackKey: 'track-09', label: 'Track 09' },
        items: [
          {
            itemId: 'turn-1',
            speaker: '가',
            segments: [
              { kind: 'text', text: '저는 ' },
              { kind: 'blank', blankId: 'turn-1a', acceptedAnswers: ['민수'] },
              { kind: 'text', text: '예요. ' },
              { kind: 'blank', blankId: 'turn-1b', acceptedAnswers: ['한국', '대한민국'] },
              { kind: 'text', text: ' 사람이에요.' },
            ],
          },
        ],
      },
    }

    const missingTrack = gradeExerciseBlock(
      multiFill,
      {
        'turn-1a': { kind: 'text', value: 'wrong' },
        'turn-1b': { kind: 'text', value: 'wrong' },
      },
      { availableTrackKeys: new Set<string>() },
    )
    expect(missingTrack).toMatchObject({
      gradableCount: 0,
      correctCount: 0,
      unavailableMediaCount: 2,
      items: [
        { itemId: 'turn-1a', status: 'unavailable_media' },
        { itemId: 'turn-1b', status: 'unavailable_media' },
      ],
    })

    const graded = gradeExerciseBlock(
      multiFill,
      {
        'turn-1a': { kind: 'text', value: ' 민수 ' },
        'turn-1b': { kind: 'text', value: '미국' },
      },
      { availableTrackKeys: new Set(['track-09']) },
    )
    expect(graded).toMatchObject({
      gradableCount: 2,
      correctCount: 1,
      unavailableMediaCount: 0,
      items: [
        { itemId: 'turn-1a', status: 'correct' },
        { itemId: 'turn-1b', status: 'incorrect' },
      ],
    })
  })

  it('grades exercise-table auto-graded cells and draft self-planning cells with trackKey protection', () => {
    const tableBlock: EbookExerciseBlock = {
      blockId: 'b-table-ex',
      kind: 'exercise-table',
      exerciseVersion: 1,
      payload: {
        audioCue: { cueId: 'c-tbl-t10', trackKey: 'track-10' },
        headers: ['이름', '국적', '메모'],
        rows: [
          {
            rowId: 'row-1',
            cells: [
              { kind: 'static', text: '민수' },
              { kind: 'input', itemId: 'cell-nat', acceptedAnswers: ['한국'] },
              { kind: 'input', itemId: 'cell-plan' },
            ],
          },
        ],
      },
    }

    const graded = gradeExerciseBlock(
      tableBlock,
      {
        'cell-nat': { kind: 'text', value: '한국.' },
        'cell-plan': { kind: 'text', value: '자기소개 계획' },
      },
      { availableTrackKeys: new Set(['track-10']) },
    )
    expect(graded).toMatchObject({
      gradableCount: 1,
      correctCount: 1,
      unavailableMediaCount: 0,
      items: [
        { itemId: 'cell-nat', status: 'correct' },
        { itemId: 'cell-plan', status: 'draft' },
      ],
    })

    const missingTrack = gradeExerciseBlock(
      tableBlock,
      {
        'cell-nat': { kind: 'text', value: 'wrong' },
        'cell-plan': { kind: 'text', value: 'note' },
      },
      { availableTrackKeys: new Set<string>() },
    )
    expect(missingTrack).toMatchObject({
      gradableCount: 0,
      correctCount: 0,
      unavailableMediaCount: 2,
      items: [
        { itemId: 'cell-nat', status: 'unavailable_media' },
        { itemId: 'cell-plan', status: 'unavailable_media' },
      ],
    })
  })
})

describe('exerciseVersion semantic diff for multi-blank exercise-fill and exercise-table', () => {
  const baseDoc: EbookChapterDocument = {
    schemaVersion: 1,
    templateKey: 'korean-general/book-1',
    pages: [
      {
        pageId: 'p-1',
        pageOrder: 1,
        pageLabel: '41',
        pageKind: 'listening',
        blocks: [
          {
            blockId: 'b-multi',
            kind: 'exercise-fill',
            exerciseVersion: 1,
            payload: {
              items: [
                {
                  itemId: 'item-1',
                  segments: [
                    { kind: 'text', text: '저는 ' },
                    { kind: 'blank', blankId: 'blk-1', acceptedAnswers: ['민수'] },
                    { kind: 'text', text: '이고 ' },
                    { kind: 'blank', blankId: 'blk-2', acceptedAnswers: ['학생'] },
                    { kind: 'text', text: '이에요.' },
                  ],
                },
              ],
            },
          },
          {
            blockId: 'b-tbl',
            kind: 'exercise-table',
            exerciseVersion: 1,
            payload: {
              headers: ['이름', '국적'],
              rows: [
                {
                  rowId: 'r-1',
                  cells: [
                    { kind: 'static', text: '민수' },
                    { kind: 'input', itemId: 't-1', acceptedAnswers: ['한국'] },
                  ],
                },
              ],
            },
          },
        ],
      },
    ],
  }

  it('flags changed acceptedAnswers and added/removed blanks on multi-blank exercise-fill without version bump', () => {
    const layoutChange = structuredClone(baseDoc)
    const multiLayout = layoutChange.pages[0]!.blocks[0]
    if (multiLayout?.kind === 'exercise-fill') {
      multiLayout.payload.layout = 'dialogue'
    }
    expect(diffExerciseSemantics(baseDoc, layoutChange)).toEqual([])
    if (multiLayout?.kind === 'exercise-fill') {
      expect(
        gradeExerciseBlock(multiLayout, {
          'blk-1': { kind: 'text', value: '민수' },
          'blk-2': { kind: 'text', value: '학생' },
        }),
      ).toMatchObject({ gradableCount: 2, correctCount: 2 })
    }

    const typoText = structuredClone(baseDoc)
    const multiTypo = typoText.pages[0]!.blocks[0]
    if (multiTypo?.kind === 'exercise-fill' && multiTypo.payload.items![0]?.segments?.[0]?.kind === 'text') {
      multiTypo.payload.items![0].segments[0].text = '안녕하세요, 저는 '
    }
    expect(diffExerciseSemantics(baseDoc, typoText)).toEqual([])

    const changedBlank = structuredClone(baseDoc)
    const multiChanged = changedBlank.pages[0]!.blocks[0]
    if (multiChanged?.kind === 'exercise-fill' && multiChanged.payload.items![0]?.segments?.[1]?.kind === 'blank') {
      multiChanged.payload.items![0].segments[1].acceptedAnswers = ['지민']
    }
    expect(diffExerciseSemantics(baseDoc, changedBlank)).toEqual([
      { blockId: 'b-multi', itemId: 'blk-1', previousVersion: 1, nextVersion: 1, reason: 'answers_changed' },
    ])
    if (multiChanged?.kind === 'exercise-fill') multiChanged.exerciseVersion = 2
    expect(diffExerciseSemantics(baseDoc, changedBlank)).toEqual([])

    const addedBlank = structuredClone(baseDoc)
    const multiAdded = addedBlank.pages[0]!.blocks[0]
    if (multiAdded?.kind === 'exercise-fill') {
      multiAdded.payload.items![0]?.segments?.push({ kind: 'blank', blankId: 'blk-3', acceptedAnswers: ['서울'] })
    }
    expect(diffExerciseSemantics(baseDoc, addedBlank)).toEqual([
      { blockId: 'b-multi', itemId: 'blk-3', previousVersion: 1, nextVersion: 1, reason: 'answers_changed' },
    ])

    const removedBlank = structuredClone(baseDoc)
    const multiRemoved = removedBlank.pages[0]!.blocks[0]
    if (multiRemoved?.kind === 'exercise-fill') {
      multiRemoved.payload.items![0]?.segments?.splice(3, 1)
    }
    expect(diffExerciseSemantics(baseDoc, removedBlank)).toEqual([
      { blockId: 'b-multi', itemId: 'blk-2', previousVersion: 1, nextVersion: 1, reason: 'answers_changed' },
    ])

    const collidingBase = structuredClone(baseDoc)
    const collidingBlock = collidingBase.pages[0]!.blocks[0]
    if (collidingBlock?.kind === 'exercise-fill' && collidingBlock.payload.items![0]?.segments?.[1]?.kind === 'blank') {
      collidingBlock.payload.items![0].segments[1].blankId = 'item-1'
    }
    const collidingAdded = structuredClone(collidingBase)
    const collidingAddedBlock = collidingAdded.pages[0]!.blocks[0]
    if (collidingAddedBlock?.kind === 'exercise-fill') {
      collidingAddedBlock.payload.items![0]?.segments?.push({ kind: 'blank', blankId: 'blk-extra', acceptedAnswers: ['부산'] })
    }
    expect(diffExerciseSemantics(collidingBase, collidingAdded)).toEqual([
      { blockId: 'b-multi', itemId: 'blk-extra', previousVersion: 1, nextVersion: 1, reason: 'answers_changed' },
    ])
  })

  it('flags changed acceptedAnswers and added/removed input cells on exercise-table without version bump', () => {
    const staticEdit = structuredClone(baseDoc)
    const tblStatic = staticEdit.pages[0]!.blocks[1]
    if (tblStatic?.kind === 'exercise-table' && tblStatic.payload.rows[0]?.cells[0]?.kind === 'static') {
      tblStatic.payload.rows[0].cells[0].text = '김민수'
    }
    expect(diffExerciseSemantics(baseDoc, staticEdit)).toEqual([])

    const changedCell = structuredClone(baseDoc)
    const tblChanged = changedCell.pages[0]!.blocks[1]
    if (tblChanged?.kind === 'exercise-table' && tblChanged.payload.rows[0]?.cells[1]?.kind === 'input') {
      tblChanged.payload.rows[0].cells[1].acceptedAnswers = ['베트남']
    }
    expect(diffExerciseSemantics(baseDoc, changedCell)).toEqual([
      { blockId: 'b-tbl', itemId: 't-1', previousVersion: 1, nextVersion: 1, reason: 'answers_changed' },
    ])
    if (tblChanged?.kind === 'exercise-table') tblChanged.exerciseVersion = 2
    expect(diffExerciseSemantics(baseDoc, changedCell)).toEqual([])

    const addedCell = structuredClone(baseDoc)
    const tblAdded = addedCell.pages[0]!.blocks[1]
    if (tblAdded?.kind === 'exercise-table') {
      tblAdded.payload.rows[0]?.cells.push({ kind: 'input', itemId: 't-2', acceptedAnswers: ['학생'] })
    }
    expect(diffExerciseSemantics(baseDoc, addedCell).length).toBeGreaterThan(0)

    const removedCell = structuredClone(baseDoc)
    const tblRemoved = removedCell.pages[0]!.blocks[1]
    if (tblRemoved?.kind === 'exercise-table') {
      tblRemoved.payload.rows[0]?.cells.splice(1, 1)
    }
    expect(diffExerciseSemantics(baseDoc, removedCell).length).toBeGreaterThan(0)

    expect(checkNoReusedDeletedIds(new Set(['blk-2', 't-1']), baseDoc)).toEqual(['blk-2', 't-1'])
  })

  it('K24: supports ignoreWhitespace on exercise-fill and exercise-table with matchedBookForm and semantic diff', () => {
    expect(normalizeAnswerText('이천 구년 유월 육 일', { ignoreWhitespace: true })).toBe('이천구년유월육일')

    const fillStrict: EbookExerciseBlock = {
      blockId: 'k24-fill-strict',
      kind: 'exercise-fill',
      exerciseVersion: 1,
      payload: {
        items: [
          {
            itemId: 'i1',
            segments: [{ kind: 'blank', blankId: 'b1', acceptedAnswers: ['이천구 년 유월 육일'] }],
          },
        ],
      },
    }
    expect(gradeExerciseBlock(fillStrict, { b1: { kind: 'text', value: '이천 구년 유월 육 일' } }).items[0]).toEqual({
      itemId: 'b1',
      status: 'incorrect',
    })

    const fillIgnore: EbookExerciseBlock = {
      blockId: 'k24-fill-ws',
      kind: 'exercise-fill',
      exerciseVersion: 1,
      payload: {
        items: [
          {
            itemId: 'i1',
            ignoreWhitespace: true,
            segments: [{ kind: 'blank', blankId: 'b1', acceptedAnswers: ['이천구 년 유월 육일'] }],
          },
        ],
      },
    }
    expect(gradeExerciseBlock(fillIgnore, { b1: { kind: 'text', value: '이천 구년 유월 육 일' } }).items[0]).toEqual({
      itemId: 'b1',
      status: 'correct',
      matchedNormalizedForm: '이천구 년 유월 육일',
    })
    expect(gradeExerciseBlock(fillIgnore, { b1: { kind: 'text', value: '이천구 년 유월 육일' } }).items[0]).toEqual({
      itemId: 'b1',
      status: 'correct',
    })
    expect(gradeExerciseBlock(fillIgnore, { b1: { kind: 'text', value: '     ' } }).items[0]).toEqual({
      itemId: 'b1',
      status: 'unanswered',
    })

    const tblIgnore: EbookExerciseBlock = {
      blockId: 'k24-tbl-ws',
      kind: 'exercise-table',
      exerciseVersion: 1,
      payload: {
        headers: ['날짜', '읽기'],
        rows: [
          {
            rowId: 'r1',
            cells: [
              { kind: 'static', text: '2009.6.6' },
              { kind: 'input', itemId: 'c1', acceptedAnswers: ['이천구 년 유월 육일'], ignoreWhitespace: true },
            ],
          },
        ],
      },
    }
    expect(gradeExerciseBlock(tblIgnore, { c1: { kind: 'text', value: '이천 구년 유월 육 일' } }).items[0]).toEqual({
      itemId: 'c1',
      status: 'correct',
      matchedNormalizedForm: '이천구 년 유월 육일',
    })
    expect(gradeExerciseBlock(tblIgnore, { c1: { kind: 'text', value: '이천구 년 유월 육일' } }).items[0]).toEqual({
      itemId: 'c1',
      status: 'correct',
    })
    expect(gradeExerciseBlock(tblIgnore, { c1: { kind: 'text', value: '   ' } }).items[0]).toEqual({
      itemId: 'c1',
      status: 'unanswered',
    })

    const wsDocA: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '1',
          pageKind: 'exercise',
          blocks: [fillStrict, tblIgnore],
        },
      ],
    }
    const wsDocB = structuredClone(wsDocA)
    const b0 = wsDocB.pages[0]!.blocks[0]
    if (b0?.kind === 'exercise-fill') b0.payload.items![0]!.ignoreWhitespace = true
    const b1 = wsDocB.pages[0]!.blocks[1]
    if (b1?.kind === 'exercise-table' && b1.payload.rows[0]?.cells[1]?.kind === 'input') {
      b1.payload.rows[0].cells[1].ignoreWhitespace = false
    }
    expect(diffExerciseSemantics(wsDocA, wsDocB)).toEqual([
      { blockId: 'k24-fill-strict', itemId: 'b1', previousVersion: 1, nextVersion: 1, reason: 'answers_changed' },
      { blockId: 'k24-tbl-ws', itemId: 'c1', previousVersion: 1, nextVersion: 1, reason: 'answers_changed' },
    ])
  })
})
