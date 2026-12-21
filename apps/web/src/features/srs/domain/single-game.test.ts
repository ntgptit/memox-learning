import { describe, expect, it } from 'vitest'

import { MS_PER_DAY } from '@/shared/lib/dates'

import type { SrsBoxPosition } from './box-position'
import type { CardSrsState } from './card-state'
import { applySingleGameAnswer, isSingleGameSelection, singleGamePriority } from './single-game'

const now = new Date('2026-11-10T12:00:00.000Z')
const state = (boxPosition: SrsBoxPosition | null, overrides: Partial<CardSrsState> = {}): CardSrsState => ({
  isExcluded: false,
  boxPosition,
  reviewIntervalMs: boxPosition !== null && boxPosition >= 1 && boxPosition <= 7 ? MS_PER_DAY : 0,
  progressPercent: 0,
  lastAnsweredAt: '2026-11-09T00:00:00.000Z',
  ...overrides,
})
const input = (boxPosition: SrsBoxPosition | null) => ({ boxPosition, attemptCount: 2, successCount: 1, wrongAnswerAction: 'move_to_first_box' as const })

describe('singleGamePriority', () => {
  it('leitner asks due, then learning, then new cards; never learned or excluded', () => {
    expect(singleGamePriority('leitner', state(3), now)).toBe(0)
    expect(singleGamePriority('leitner', state(3, { lastAnsweredAt: now.toISOString() }), now)).toBe(1)
    expect(singleGamePriority('leitner', state(0), now)).toBe(2)
    expect(singleGamePriority('leitner', state(null), now)).toBe(2)
    expect(singleGamePriority('leitner', state(100), now)).toBeNull()
    expect(singleGamePriority('leitner', state(3, { isExcluded: true }), now)).toBeNull()
  })

  it('simple asks every card; blitz every card not learned', () => {
    expect(singleGamePriority('simple', state(100), now)).toBe(0)
    expect(singleGamePriority('blitz', state(100), now)).toBeNull()
    expect(singleGamePriority('blitz', state(0), now)).toBe(0)
    expect(singleGamePriority('simple', state(4, { isExcluded: true }), now)).toBeNull()
  })
})

describe('applySingleGameAnswer', () => {
  const due = { isDue: true, lastAnsweredAt: '2026-11-01T00:00:00.000Z' }
  const notDue = { isDue: false, lastAnsweredAt: '2026-11-10T08:00:00.000Z' }

  it('leitner, due card: like Review; a wrong answer that moves it back clears the mark (BR-MSMP-015)', () => {
    expect(applySingleGameAnswer('leitner', input(3), 'correct', now, due)).toMatchObject({ boxPosition: 4, attemptCount: 3, successCount: 2, clearModeCheckMark: false })
    expect(applySingleGameAnswer('leitner', input(5), 'wrong', now, due)).toMatchObject({ boxPosition: 1, attemptCount: 3, clearModeCheckMark: true })
    expect(applySingleGameAnswer('leitner', { ...input(5), wrongAnswerAction: 'move_to_previous_box' }, 'wrong', now, due)).toMatchObject({ boxPosition: 4, clearModeCheckMark: true })
    expect(applySingleGameAnswer('leitner', { ...input(5), wrongAnswerAction: 'nothing' }, 'wrong', now, due)).toMatchObject({ boxPosition: 5, clearModeCheckMark: false })
  })

  it('"I forgot" clears the mark in every selection (BR-MSMP-008)', () => {
    for (const selection of ['leitner', 'simple', 'blitz'] as const) {
      expect(applySingleGameAnswer(selection, input(4), 'forgot', now, due)).toMatchObject({ boxPosition: 0, clearGameProgress: true, clearModeCheckMark: true })
    }
  })

  it('"I forgot" gives the same result in Simple, Leitner and Blitz, whatever the box, the due state or the wrong-answer action (UC-MSMP-FORGET)', () => {
    for (const boxPosition of [null, 0, 1, 4, 7, 100] as const) {
      for (const wrongAnswerAction of ['nothing', 'move_to_first_box', 'move_to_previous_box', 'reset_to_new'] as const) {
        for (const timing of [due, notDue]) {
          const effects = (['leitner', 'simple', 'blitz'] as const).map((selection) =>
            applySingleGameAnswer(selection, { ...input(boxPosition), wrongAnswerAction }, 'forgot', now, timing),
          )
          expect(effects[1]).toEqual(effects[0])
          expect(effects[2]).toEqual(effects[0])
          expect(effects[0]).toMatchObject({ boxPosition: 0, clearGameProgress: true, clearModeCheckMark: true })
        }
      }
    }
  })

  it('leitner, card being learned but not due: correct changes nothing, wrong follows the box action (TC-SRS-023)', () => {
    expect(applySingleGameAnswer('leitner', input(4), 'correct', now, notDue)).toEqual({
      boxPosition: 4,
      attemptCount: 2,
      successCount: 1,
      lastAnsweredAt: notDue.lastAnsweredAt,
      clearGameProgress: false,
      clearModeCheckMark: false,
    })
    expect(applySingleGameAnswer('leitner', input(4), 'wrong', now, notDue)).toMatchObject({ boxPosition: 1, attemptCount: 3, lastAnsweredAt: now.toISOString(), clearModeCheckMark: true })
  })

  it('leitner, new card: scored like a box answer and keeps its game progress (TC-SRS-021)', () => {
    expect(applySingleGameAnswer('leitner', input(0), 'correct', now, notDue)).toMatchObject({ boxPosition: 1, attemptCount: 3, successCount: 2 })
    expect(applySingleGameAnswer('leitner', input(0), 'wrong', now, notDue)).toMatchObject({ boxPosition: 1, attemptCount: 3, clearModeCheckMark: false })
    for (const action of ['nothing', 'reset_to_new', 'move_to_previous_box'] as const) {
      expect(applySingleGameAnswer('leitner', { ...input(0), wrongAnswerAction: action }, 'wrong', now, notDue)).toMatchObject({
        boxPosition: 0,
        attemptCount: 3,
        clearGameProgress: false,
        clearModeCheckMark: false,
      })
    }
  })

  it('simple: correct straight to learned, wrong back to new with game progress cleared', () => {
    expect(applySingleGameAnswer('simple', input(2), 'correct', now, due)).toMatchObject({ boxPosition: 100, successCount: 2 })
    expect(applySingleGameAnswer('simple', input(6), 'wrong', now, due)).toMatchObject({ boxPosition: 0, clearGameProgress: true, attemptCount: 3, clearModeCheckMark: false })
  })

  it('blitz: correct straight to learned, wrong keeps the box and clears game progress', () => {
    expect(applySingleGameAnswer('blitz', input(0), 'correct', now, due).boxPosition).toBe(100)
    expect(applySingleGameAnswer('blitz', input(4), 'wrong', now, due)).toMatchObject({ boxPosition: 4, clearGameProgress: true })
  })

  it('validates the stored preference', () => {
    expect(isSingleGameSelection('blitz')).toBe(true)
    expect(isSingleGameSelection('random')).toBe(false)
  })
})
