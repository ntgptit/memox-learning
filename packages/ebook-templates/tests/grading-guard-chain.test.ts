import { describe, expect, it } from 'vitest'

import { evaluateGradeGuardChain, gradeExerciseBlock, type EbookExerciseBlock } from '../src/core/schema/index.ts'

describe('Grading Guard Chain (TEST-03)', () => {
  it('enforces invariant priority: context > missingMedia > ungraded > unanswered > evaluate', () => {
    expect(
      evaluateGradeGuardChain({
        itemId: 'i1',
        isContext: true,
        missingMedia: true,
        ungraded: false,
        isEmpty: true,
        evaluate: () => false,
      }),
    ).toBeNull()

    expect(
      evaluateGradeGuardChain({
        itemId: 'i2',
        missingMedia: true,
        ungraded: false,
        isEmpty: false,
        evaluate: () => false,
      }),
    ).toEqual({ itemId: 'i2', status: 'unavailable_media' })

    expect(
      evaluateGradeGuardChain({
        itemId: 'i3',
        missingMedia: false,
        ungraded: true,
        isEmpty: true,
        evaluate: () => false,
      }),
    ).toBeNull()

    expect(
      evaluateGradeGuardChain({
        itemId: 'i4',
        missingMedia: false,
        ungraded: true,
        isEmpty: false,
        evaluate: () => false,
      }),
    ).toEqual({ itemId: 'i4', status: 'draft' })

    expect(
      evaluateGradeGuardChain({
        itemId: 'i5',
        missingMedia: false,
        ungraded: false,
        isEmpty: true,
        evaluate: () => true,
      }),
    ).toEqual({ itemId: 'i5', status: 'unanswered' })

    expect(
      evaluateGradeGuardChain({
        itemId: 'i6',
        missingMedia: false,
        ungraded: false,
        isEmpty: false,
        evaluate: () => true,
      }),
    ).toEqual({ itemId: 'i6', status: 'correct' })

    expect(
      evaluateGradeGuardChain({
        itemId: 'i7',
        missingMedia: false,
        ungraded: false,
        isEmpty: false,
        evaluate: () => false,
      }),
    ).toEqual({ itemId: 'i7', status: 'incorrect' })
  })

  it('never marks a wrong answer as incorrect when required audio/media is missing across all 5 exercise kinds', () => {
    const missingOpts = { availableMediaAssetIds: new Set<string>(), availableTrackKeys: new Set<string>() }
    const missingCue = { cueId: 'cue-missing', assetId: null, trackKey: 'cd1-track-99' }

    const blocks: Array<{ block: EbookExerciseBlock; answers: Record<string, Parameters<typeof gradeExerciseBlock>[1][string]> }> = [
      {
        block: {
          blockId: 'b-fill',
          kind: 'exercise-fill',
          exerciseVersion: 1,
          payload: { audioCue: missingCue, items: [{ itemId: 'f1', promptBefore: 'A', acceptedAnswers: ['right'] }] },
        },
        answers: { f1: { kind: 'text', value: 'wrong' } },
      },
      {
        block: {
          blockId: 'b-choice',
          kind: 'exercise-choice',
          exerciseVersion: 1,
          payload: {
            audioCue: missingCue,
            items: [{ itemId: 'c1', options: [{ optionId: 'o1', label: 'A' }, { optionId: 'o2', label: 'B' }], correctOptionIds: ['o1'] }],
          },
        },
        answers: { c1: { kind: 'choice', optionIds: ['o2'] } },
      },
      {
        block: {
          blockId: 'b-match',
          kind: 'exercise-match',
          exerciseVersion: 1,
          payload: {
            audioCue: missingCue,
            leftItems: [{ itemId: 'm1', label: 'L1' }],
            rightOptions: [{ optionId: 'r1', label: 'R1' }, { optionId: 'r2', label: 'R2' }],
            pairs: [{ itemId: 'm1', optionId: 'r1' }],
          },
        },
        answers: { m1: { kind: 'match', optionId: 'r2' } },
      },
      {
        block: {
          blockId: 'b-order',
          kind: 'exercise-order',
          exerciseVersion: 1,
          payload: {
            audioCue: missingCue,
            items: [{ itemId: 'ord1', tokens: [{ optionId: 't1', text: 'A' }, { optionId: 't2', text: 'B' }], correctOrders: [['t1', 't2']] }],
          },
        },
        answers: { ord1: { kind: 'order', optionIds: ['t2', 't1'] } },
      },
      {
        block: {
          blockId: 'b-table',
          kind: 'exercise-table',
          exerciseVersion: 1,
          payload: {
            audioCue: missingCue,
            headers: ['Col'],
            rows: [{ rowId: 'row1', cells: [{ kind: 'input', itemId: 'tbl1', acceptedAnswers: ['ok'] }] }],
          },
        },
        answers: { tbl1: { kind: 'text', value: 'wrong' } },
      },
    ]

    for (const { block, answers } of blocks) {
      const result = gradeExerciseBlock(block, answers, missingOpts)
      expect(result.items[0]?.status, block.kind).toBe('unavailable_media')
      expect(result.unavailableMediaCount, block.kind).toBe(1)
      expect(result.gradableCount, block.kind).toBe(0)
    }
  })
})
