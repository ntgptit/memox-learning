import type { EbookChapterDocument } from '@memox/ebook-templates/schema'
import { describe, expect, it } from 'vitest'

import {
  computeBookExercisePct,
  computeChapterExerciseStats,
  extractPracticeItemsFromDocument,
  isChapterFinished,
} from './ebook-exercise-progress'
import {
  computeBookCompletionPct,
  computeChapterCompletion,
  ebookAnswerRowId,
  ebookBookProgressRowId,
  ebookChapterProgressRowId,
  ebookLibraryRowId,
  extractExerciseVersions,
  isBookFinished,
  mergeRevisionAnswers,
} from './ebook-progress'

const EXERCISE_DOC: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'korean-general/book-1',
  pages: [
    {
      pageId: 'p1',
      pageOrder: 1,
      pageLabel: '40',
      pageKind: 'practice-page',
      blocks: [
        {
          blockId: 'ex-choice',
          kind: 'exercise-choice',
          exerciseVersion: 2,
          payload: {
            items: [
              {
                itemId: 'item-1',
                options: [{ optionId: 'o1', label: 'A' }],
                correctOptionIds: ['o1'],
              },
            ],
          },
        },
        {
          blockId: 'ex-fill',
          kind: 'exercise-fill',
          exerciseVersion: 1,
          payload: {
            items: [{ itemId: 'item-2', acceptedAnswers: ['한국'] }],
          },
        },
      ],
    },
  ],
}

describe('ebook-progress', () => {
  it('builds deterministic learner row IDs', () => {
    expect(ebookAnswerRowId('u1', 'ch1', 'blk1', 'it1', 3)).toBe('u1:ch1:blk1:it1:3')
    expect(ebookLibraryRowId('u1', 'eb1')).toBe('u1:eb1')
    expect(ebookBookProgressRowId('u1', 'eb1')).toBe('u1:eb1')
    expect(ebookChapterProgressRowId('u1', 'ch1')).toBe('u1:ch1')
  })

  it('extracts exercise versions for exercise blocks only', () => {
    const versions = extractExerciseVersions(EXERCISE_DOC)
    expect(versions.get('ex-choice')).toBe(2)
    expect(versions.get('ex-fill')).toBe(1)
    expect(versions.size).toBe(2)
  })

  it('merges revision answers, skips tombstones, and flags outdated exercise versions', () => {
    const merged = mergeRevisionAnswers(
      [
        {
          blockId: 'ex-choice',
          itemId: 'item-1',
          exerciseVersion: 1,
          answerJson: JSON.stringify({ kind: 'choice', optionIds: ['o1'] }),
          isChecked: true,
          clientEventAt: '2026-12-10T01:00:00.000Z',
          deletedAt: null,
        },
        {
          blockId: 'ex-fill',
          itemId: 'item-2',
          exerciseVersion: 1,
          answerJson: JSON.stringify({ kind: 'text', value: '한국' }),
          isChecked: true,
          clientEventAt: '2026-12-10T02:00:00.000Z',
          deletedAt: null,
        },
        {
          blockId: 'ex-fill',
          itemId: 'item-3',
          exerciseVersion: 1,
          answerJson: JSON.stringify({ kind: 'text', value: 'deleted' }),
          isChecked: false,
          clientEventAt: '2026-12-10T03:00:00.000Z',
          deletedAt: '2026-12-10T04:00:00.000Z',
        },
      ],
      EXERCISE_DOC,
    )

    expect(merged['ex-choice:item-1']).toEqual({
      value: { kind: 'choice', optionIds: ['o1'] },
      exerciseVersion: 1,
      checked: true,
      outdated: true,
    })
    expect(merged['ex-fill:item-2']).toEqual({
      value: { kind: 'text', value: '한국' },
      exerciseVersion: 1,
      checked: true,
      outdated: false,
    })
    expect(merged['ex-fill:item-3']).toBeUndefined()
  })

  it('prefers the current exercise version over an older version row for the same item', () => {
    const merged = mergeRevisionAnswers(
      [
        {
          blockId: 'ex-choice',
          itemId: 'item-1',
          exerciseVersion: 1,
          answerJson: JSON.stringify({ kind: 'choice', optionIds: ['old'] }),
          isChecked: true,
          clientEventAt: '2026-12-10T01:00:00.000Z',
          deletedAt: null,
        },
        {
          blockId: 'ex-choice',
          itemId: 'item-1',
          exerciseVersion: 2,
          answerJson: JSON.stringify({ kind: 'choice', optionIds: ['o1'] }),
          isChecked: false,
          clientEventAt: '2026-12-10T02:00:00.000Z',
          deletedAt: null,
        },
      ],
      EXERCISE_DOC,
    )

    expect(merged['ex-choice:item-1']).toEqual({
      value: { kind: 'choice', optionIds: ['o1'] },
      exerciseVersion: 2,
      checked: false,
      outdated: false,
    })
  })

  it('lets a newer tombstone suppress an older active row on the same item and compares timestamps by epoch ms', () => {
    const merged = mergeRevisionAnswers(
      [
        {
          blockId: 'ex-choice',
          itemId: 'item-1',
          exerciseVersion: 2,
          answerJson: JSON.stringify({ kind: 'choice', optionIds: ['o1'] }),
          isChecked: false,
          clientEventAt: '2026-12-15T10:00:00.100Z',
          deletedAt: null,
        },
        {
          blockId: 'ex-choice',
          itemId: 'item-1',
          exerciseVersion: 2,
          answerJson: JSON.stringify({ kind: 'choice', optionIds: ['o1'] }),
          isChecked: false,
          clientEventAt: '2026-12-15T10:00:00.1009+00:00',
          deletedAt: '2026-12-15T10:00:00.500+00:00',
        },
      ],
      EXERCISE_DOC,
    )
    expect(merged['ex-choice:item-1']).toBeUndefined()

    const resurrected = mergeRevisionAnswers(
      [
        {
          blockId: 'ex-choice',
          itemId: 'item-1',
          exerciseVersion: 2,
          answerJson: JSON.stringify({ kind: 'choice', optionIds: ['o1'] }),
          isChecked: false,
          clientEventAt: '2026-12-15T10:00:00.100+00:00',
          deletedAt: '2026-12-15T10:00:00.100+00:00',
        },
        {
          blockId: 'ex-choice',
          itemId: 'item-1',
          exerciseVersion: 2,
          answerJson: JSON.stringify({ kind: 'choice', optionIds: ['o2'] }),
          isChecked: false,
          clientEventAt: '2026-12-15T10:00:00.200Z',
          deletedAt: null,
        },
      ],
      EXERCISE_DOC,
    )
    expect(resurrected['ex-choice:item-1']?.value).toEqual({ kind: 'choice', optionIds: ['o2'] })
  })

  it('computes monotonic chapter completion and average book completion', () => {
    expect(computeChapterCompletion(1, 4, 20)).toBe(50)
    expect(computeChapterCompletion(0, 4, 80)).toBe(80)
    expect(computeBookCompletionPct([{ completionPct: 100 }, { completionPct: 50 }])).toBe(75)
    expect(computeBookCompletionPct([])).toBe(0)
  })

  it('caps an unfinished book at 99 % and reports finished only when every chapter reaches 100 %', () => {
    expect(computeBookCompletionPct([{ completionPct: 100 }, { completionPct: 99 }])).toBe(99)
    expect(isBookFinished([{ completionPct: 100 }, { completionPct: 99 }])).toBe(false)
    expect(computeBookCompletionPct([{ completionPct: 100 }, { completionPct: 100 }])).toBe(100)
    expect(isBookFinished([{ completionPct: 100 }, { completionPct: 140 }])).toBe(true)
    expect(isBookFinished([])).toBe(false)
  })

  it('requires both reading 100% and all practice exercises checked to mark a chapter or book finished', () => {
    expect(isChapterFinished({ completionPct: 100, exerciseChecked: 0, exerciseTotal: 10 })).toBe(false)
    expect(isChapterFinished({ completionPct: 99, exerciseChecked: 10, exerciseTotal: 10 })).toBe(false)
    expect(isChapterFinished({ completionPct: 100, exerciseChecked: 10, exerciseTotal: 10 })).toBe(true)
    expect(isChapterFinished({ completionPct: 100, exerciseChecked: 0, exerciseTotal: 0 })).toBe(true)
    expect(isBookFinished([{ completionPct: 100, exerciseChecked: 5, exerciseTotal: 10 }])).toBe(false)
    expect(isBookFinished([{ completionPct: 100, exerciseChecked: 10, exerciseTotal: 10 }])).toBe(true)
    expect(computeBookExercisePct(99, 100)).toBe(99)
    expect(computeBookExercisePct(100, 100)).toBe(100)

    const items = [
      { blockId: 'ex-1', itemId: 'i1', exerciseVersion: 2 },
      { blockId: 'ex-1', itemId: 'i2', exerciseVersion: 2 },
    ]
    const stats = computeChapterExerciseStats(items, [
      { chapterId: 'c1', blockId: 'ex-1', itemId: 'i1', exerciseVersion: 1, isChecked: true, clientEventAt: '2026-12-20T00:00:00.000Z', deletedAt: null },
      { chapterId: 'c1', blockId: 'ex-1', itemId: 'i1', exerciseVersion: 2, isChecked: true, clientEventAt: '2026-12-20T00:01:00.000Z', deletedAt: null },
      { chapterId: 'c1', blockId: 'ex-1', itemId: 'i2', exerciseVersion: 2, isChecked: true, clientEventAt: '2026-12-20T00:01:00.000Z', deletedAt: null },
      { chapterId: 'c1', blockId: 'ex-1', itemId: 'i2', exerciseVersion: 2, isChecked: false, clientEventAt: '2026-12-20T00:02:00.000Z', deletedAt: '2026-12-20T00:02:00.000Z' },
    ])
    expect(stats).toEqual({ exerciseChecked: 1, exerciseTotal: 2 })
  })

  it('excludes given worked examples and includes exercise-fill lines in practice item totals', () => {
    const docWithGiven: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '12',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'ex-fill-lines',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'item-ex',
                    lines: [
                      {
                        lineId: 'l-ex',
                        speaker: '가',
                        segments: [
                          { kind: 'blank', blankId: 'b-ex', acceptedAnswers: ['가요'], given: true },
                        ],
                      },
                    ],
                  },
                  {
                    itemId: 'item-q',
                    lines: [
                      {
                        lineId: 'l-q',
                        speaker: '나',
                        segments: [
                          { kind: 'blank', blankId: 'b-q', acceptedAnswers: ['와요'] },
                        ],
                      },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'ex-choice-given',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'cg-1',
                    given: true,
                    options: [
                      { optionId: 'o1', label: 'A' },
                      { optionId: 'o2', label: 'B' },
                    ],
                    correctOptionIds: ['o1'],
                  },
                  {
                    itemId: 'cg-2',
                    options: [
                      { optionId: 'o3', label: 'C' },
                      { optionId: 'o4', label: 'D' },
                    ],
                    correctOptionIds: ['o4'],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const items = extractPracticeItemsFromDocument(docWithGiven)
    expect(items).toEqual([
      { blockId: 'ex-fill-lines', itemId: 'b-q', exerciseVersion: 1 },
      { blockId: 'ex-choice-given', itemId: 'cg-2', exerciseVersion: 1 },
    ])
    const stats = computeChapterExerciseStats(items, [
      {
        chapterId: 'c1',
        blockId: 'ex-fill-lines',
        itemId: 'b-q',
        exerciseVersion: 1,
        isChecked: true,
        clientEventAt: '2026-12-23T01:00:00.000Z',
        deletedAt: null,
      },
      {
        chapterId: 'c1',
        blockId: 'ex-choice-given',
        itemId: 'cg-2',
        exerciseVersion: 1,
        isChecked: true,
        clientEventAt: '2026-12-23T01:01:00.000Z',
        deletedAt: null,
      },
    ])
    expect(stats).toEqual({ exerciseChecked: 2, exerciseTotal: 2 })
  })
})
