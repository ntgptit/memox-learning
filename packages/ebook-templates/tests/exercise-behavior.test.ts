import { describe, expect, it } from 'vitest'

import { lockOnCheckBehavior, retryThenRevealBehavior } from '../src/core/strategies/exercise-behavior.ts'

describe('ExerciseBehaviorStrategy built-in implementations', () => {
  it('lockOnCheckBehavior locks every checked item, never reveals answers, and never overrides score', () => {
    expect(lockOnCheckBehavior.id).toBe('lock-on-check')
    expect(
      lockOnCheckBehavior.isItemLocked({
        showCheckButton: true,
        isChecked: true,
        liveStatus: 'incorrect',
        isRevealedWrong: false,
      }),
    ).toBe(true)
    expect(
      lockOnCheckBehavior.isItemLocked({
        showCheckButton: false,
        isChecked: true,
        liveStatus: 'correct',
        isRevealedWrong: false,
      }),
    ).toBe(false)
    expect(
      lockOnCheckBehavior.canRevealWrongAnswers({
        incorrectCheckedIds: ['i1'],
        revealedWrongIds: new Set(),
      }),
    ).toBe(false)
    expect(
      lockOnCheckBehavior.computeRevealUpdate({
        incorrectCheckedIds: ['i1'],
        revealedWrongIds: new Set(),
        questionGroups: [{ label: '1', targetIds: ['i1'] }],
      }),
    ).toBeNull()
    expect(
      lockOnCheckBehavior.isItemAnswerRevealed({
        itemId: 'i1',
        displayStatus: 'incorrect',
        revealedWrongIds: new Set(['i1']),
      }),
    ).toBe(false)
    expect(
      lockOnCheckBehavior.computeScoreOverride({
        blockKind: 'exercise-fill',
        anyChecked: true,
        questionGroups: [{ label: '1', targetIds: ['a', 'b'] }],
        checkedIds: new Set(['a', 'b']),
        liveStatusOf: () => 'correct',
      }),
    ).toBeNull()
  })

  it('retryThenRevealBehavior keeps incorrect items editable until revealed and scores multi-blank fill per question', () => {
    expect(retryThenRevealBehavior.id).toBe('retry-then-reveal')
    expect(
      retryThenRevealBehavior.isItemLocked({
        showCheckButton: true,
        isChecked: true,
        liveStatus: 'incorrect',
        isRevealedWrong: false,
      }),
    ).toBe(false)
    expect(
      retryThenRevealBehavior.isItemLocked({
        showCheckButton: true,
        isChecked: true,
        liveStatus: 'incorrect',
        isRevealedWrong: true,
      }),
    ).toBe(true)
    expect(
      retryThenRevealBehavior.isItemLocked({
        showCheckButton: true,
        isChecked: true,
        liveStatus: 'correct',
        isRevealedWrong: false,
      }),
    ).toBe(true)
    expect(
      retryThenRevealBehavior.canRevealWrongAnswers({
        incorrectCheckedIds: ['b1', 'b2'],
        revealedWrongIds: new Set(['b1']),
      }),
    ).toBe(true)
    const reveal = retryThenRevealBehavior.computeRevealUpdate({
      incorrectCheckedIds: ['b1', 'b2'],
      revealedWrongIds: new Set(),
      questionGroups: [
        { label: '1', targetIds: ['b1', 'b2'] },
        { label: '2', targetIds: ['b3'] },
      ],
    })
    expect(reveal).not.toBeNull()
    expect([...reveal!.nextRevealedIds]).toEqual(['b1', 'b2'])
    expect(reveal!.revealedCount).toBe(1)
    expect(
      retryThenRevealBehavior.isItemAnswerRevealed({
        itemId: 'b1',
        displayStatus: 'incorrect',
        revealedWrongIds: reveal!.nextRevealedIds,
      }),
    ).toBe(true)
    expect(
      retryThenRevealBehavior.computeScoreOverride({
        blockKind: 'exercise-fill',
        anyChecked: true,
        questionGroups: [
          { label: '1', targetIds: ['b1', 'b2'] },
          { label: '2', targetIds: ['b3'] },
        ],
        checkedIds: new Set(['b1', 'b2', 'b3']),
        liveStatusOf: (id) => (id === 'b2' ? 'incorrect' : 'correct'),
      }),
    ).toEqual({ correct: 1, total: 2 })
  })
})
