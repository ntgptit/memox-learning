import type { EbookAnswerState } from '@memox/ebook-templates/renderer'
import type { EbookChapterDocument } from '@memox/ebook-templates/schema'
import { describe, expect, it } from 'vitest'

import {
  answerSessionKey,
  gradeAnsweredBlockItems,
  selectRollbackEntries,
  type SessionAnswerBag,
  type SessionAnswerEntry,
} from './ebook-answer-session'

function entry(itemId: string, eventMs: number): SessionAnswerEntry {
  return { blockId: 'b1', itemId, exerciseVersion: 1, state: null, eventMs }
}

describe('selectRollbackEntries', () => {
  const bag: SessionAnswerBag = {
    scopeKey: 'user-1:ch-1',
    map: {
      [answerSessionKey('b1', 'q1', 1)]: entry('q1', 100),
      [answerSessionKey('b1', 'q2', 1)]: entry('q2', 250),
    },
  }

  it('rolls back only the items whose current event is still the failed one', () => {
    expect(selectRollbackEntries(bag, 'user-1:ch-1', [entry('q1', 100), entry('q2', 100), entry('q3', 100)], 100)).toEqual([
      entry('q1', 100),
    ])
  })

  it('rolls back nothing once the session belongs to another chapter or user', () => {
    expect(selectRollbackEntries(bag, 'user-1:ch-2', [entry('q1', 100)], 100)).toEqual([])
  })
})

describe('gradeAnsweredBlockItems with a replayed track', () => {
  const document: EbookChapterDocument = {
    schemaVersion: 1,
    templateKey: 'korean-general/book-6',
    pages: [
      {
        pageId: 'p1',
        pageOrder: 1,
        pageLabel: '1',
        pageKind: 'listening',
        blocks: [
          {
            kind: 'exercise-choice',
            blockId: 'q2',
            exerciseVersion: 1,
            payload: {
              prompt: '잘 듣고 고르세요.',
              audioCue: { cueId: 'q2-cue', trackKey: 'cd1-track-04', assetId: null, label: 'TRACK 04', transcriptFallback: '대화' },
              items: [
                {
                  itemId: 'q2-1',
                  options: [
                    { optionId: 'q2-1-a', label: '학교' },
                    { optionId: 'q2-1-b', label: '공원' },
                  ],
                  correctOptionIds: ['q2-1-a'],
                },
              ],
            },
          },
          {
            kind: 'exercise-write',
            blockId: 'q4',
            exerciseVersion: 1,
            payload: {
              prompt: '다시 듣고 통역해 보세요.',
              replayOf: { blockId: 'q2' },
              responseLanguage: 'vi',
              items: [{ itemId: 'q4-1', sampleAnswer: 'Hai người gặp nhau ở trường.' }],
            },
          },
        ],
      },
    ],
  }
  const answers: Record<string, EbookAnswerState> = {
    'q4:q4-1': { value: { kind: 'text', value: 'Họ gặp ở trường.' }, exerciseVersion: 1, checked: false },
  }

  it('does not check an interpreting item whose replayed track is not offline', () => {
    expect(gradeAnsweredBlockItems(document, 'q4', 1, answers, { availableTrackKeys: new Set() })).toEqual([])
  })

  it('checks it once the replayed track is offline', () => {
    expect(gradeAnsweredBlockItems(document, 'q4', 1, answers, { availableTrackKeys: new Set(['cd1-track-04']) })).toEqual([
      { itemId: 'q4-1', value: { kind: 'text', value: 'Họ gặp ở trường.' }, isCorrect: null },
    ])
  })
})

describe('gradeAnsweredBlockItems with materialBlockIds', () => {
  const document: EbookChapterDocument = {
    schemaVersion: 1,
    templateKey: 'topik/topik-2-recipe',
    pages: [
      {
        pageId: 'p1',
        pageOrder: 1,
        pageLabel: '127',
        pageKind: 'exercise-page',
        blocks: [
          {
            kind: 'illustration',
            blockId: 'mat-1',
            payload: { assetId: 'asset-missing', alt: 'Graph' },
          },
          {
            kind: 'exercise-choice',
            blockId: 'ex-1',
            exerciseVersion: 1,
            payload: {
              items: [
                {
                  itemId: 'item-a',
                  materialBlockIds: ['mat-1'],
                  options: [
                    { optionId: 'a1', label: '①' },
                    { optionId: 'a2', label: '②' },
                  ],
                  correctOptionIds: ['a1'],
                },
                {
                  itemId: 'item-b',
                  options: [
                    { optionId: 'b1', label: '①' },
                    { optionId: 'b2', label: '②' },
                  ],
                  correctOptionIds: ['b1'],
                },
              ],
            },
          },
        ],
      },
    ],
  }

  const answers: Record<string, EbookAnswerState> = {
    'ex-1:item-a': { value: { kind: 'choice', optionIds: ['a2'] }, exerciseVersion: 1, checked: false },
    'ex-1:item-b': { value: { kind: 'choice', optionIds: ['b1'] }, exerciseVersion: 1, checked: false },
  }

  it('omits an item whose materialBlockIds illustration is missing instead of saving isCorrect=false', () => {
    expect(gradeAnsweredBlockItems(document, 'ex-1', 1, answers, { availableMediaAssetIds: new Set(['other']) })).toEqual([
      { itemId: 'item-b', value: { kind: 'choice', optionIds: ['b1'] }, isCorrect: true },
    ])
  })
})
