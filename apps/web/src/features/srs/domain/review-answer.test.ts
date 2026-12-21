import { describe, expect, it } from 'vitest'

import type { SrsBoxPosition } from './box-position'
import { applyEarlyReviewAnswer, applyReviewAnswer, isWrongAnswerAction, nextBoxUp, type WrongAnswerAction } from './review-answer'

const now = new Date('2026-11-10T08:00:00.000Z')
const at = (boxPosition: SrsBoxPosition | null, wrongAnswerAction: WrongAnswerAction = 'move_to_first_box') => ({
  boxPosition,
  attemptCount: 4,
  successCount: 2,
  wrongAnswerAction,
})

describe('applyReviewAnswer — correct', () => {
  it.each<[SrsBoxPosition | null, SrsBoxPosition]>([
    [0, 1],
    [null, 1],
    [1, 2],
    [6, 7],
    [7, 100],
    [100, 100],
  ])('box %s → %s, both counters +1, clock restarts', (from, to) => {
    expect(applyReviewAnswer(at(from), 'correct', now)).toEqual({
      boxPosition: to,
      attemptCount: 5,
      successCount: 3,
      lastAnsweredAt: now.toISOString(),
      clearGameProgress: false,
      clearModeCheckMark: false,
    })
  })
})

describe('applyReviewAnswer — wrong (decision table §1.4)', () => {
  it.each<[WrongAnswerAction, SrsBoxPosition, SrsBoxPosition, boolean, boolean]>([
    ['nothing', 4, 4, false, false],
    ['nothing', 100, 100, false, false],
    ['move_to_first_box', 5, 1, false, true],
    ['move_to_first_box', 0, 1, false, true],
    ['move_to_first_box', 100, 1, false, true],
    ['move_to_previous_box', 5, 4, false, true],
    ['move_to_previous_box', 1, 1, false, true],
    ['move_to_previous_box', 0, 0, false, true],
    ['move_to_previous_box', 100, 7, false, true],
    ['reset_to_new', 6, 0, true, false],
  ])('%s: box %s → %s', (action, from, to, clearGameProgress, clearModeCheckMark) => {
    expect(applyReviewAnswer(at(from, action), 'wrong', now)).toEqual({
      boxPosition: to,
      attemptCount: 5,
      successCount: 2,
      lastAnsweredAt: now.toISOString(),
      clearGameProgress,
      clearModeCheckMark,
    })
  })

  it('treats a card without a box as Box 0', () => {
    expect(applyReviewAnswer(at(null, 'nothing'), 'wrong', now).boxPosition).toBe(0)
  })
})

describe('applyReviewAnswer — forgot', () => {
  it('always goes back to Box 0 and clears game progress, whatever the action', () => {
    for (const action of ['nothing', 'move_to_previous_box'] as const) {
      expect(applyReviewAnswer(at(7, action), 'forgot', now)).toMatchObject({
        boxPosition: 0,
        attemptCount: 5,
        successCount: 2,
        clearGameProgress: true,
        clearModeCheckMark: false,
      })
    }
  })
})

describe('helpers', () => {
  it('nextBoxUp caps at learned', () => {
    expect(nextBoxUp(7)).toBe(100)
    expect(nextBoxUp(100)).toBe(100)
  })

  it('recognises the stored action values', () => {
    expect(isWrongAnswerAction('reset_to_new')).toBe(true)
    expect(isWrongAnswerAction('move_back')).toBe(false)
  })
})

describe('applyEarlyReviewAnswer', () => {
  const earlier = '2026-11-09T08:00:00.000Z'

  it('never improves the schedule: correct keeps box and due clock, counts the answer', () => {
    expect(applyEarlyReviewAnswer({ ...at(3), lastAnsweredAt: earlier }, 'correct', now)).toEqual({
      boxPosition: 3,
      attemptCount: 5,
      successCount: 3,
      lastAnsweredAt: earlier,
      clearGameProgress: false,
      clearModeCheckMark: false,
    })
  })

  it('handles a wrong answer like a normal review', () => {
    expect(applyEarlyReviewAnswer({ ...at(5), lastAnsweredAt: earlier }, 'wrong', now)).toMatchObject({ boxPosition: 1, lastAnsweredAt: now.toISOString() })
  })
})
