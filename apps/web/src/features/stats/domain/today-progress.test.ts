import { describe, expect, it } from 'vitest'

import { todayProgress } from './today-progress'

describe('today progress', () => {
  it('has no deck state without cards', () => {
    expect(todayProgress({ done: 0, due: 0, hasCards: false })).toEqual({ state: 'no-decks', done: 0, due: 0, total: 0, percent: null })
  })

  it('has no percentage when there is nothing to divide by', () => {
    expect(todayProgress({ done: 0, due: 0, hasCards: true })).toMatchObject({ state: 'idle', percent: null })
  })

  it('is 0 % before the first card of a due day', () => {
    expect(todayProgress({ done: 0, due: 12, hasCards: true })).toMatchObject({ state: 'not-started', percent: 0, total: 12 })
  })

  it('is partial while cards are due, never 100 % and never rounded up to it', () => {
    expect(todayProgress({ done: 18, due: 7, hasCards: true })).toMatchObject({ state: 'in-progress', percent: 72 })
    expect(todayProgress({ done: 199, due: 1, hasCards: true }).percent).toBe(99)
    expect(todayProgress({ done: 1, due: 500, hasCards: true }).percent).toBe(0)
  })

  it('is 100 % only when something was studied and nothing is due', () => {
    expect(todayProgress({ done: 5, due: 0, hasCards: true })).toMatchObject({ state: 'completed', percent: 100 })
  })

  it('counts studied cards even when decks were deleted afterwards', () => {
    expect(todayProgress({ done: 3, due: 0, hasCards: false })).toMatchObject({ state: 'completed', percent: 100 })
  })

  it('ignores negative and fractional input', () => {
    expect(todayProgress({ done: -2, due: 2.9, hasCards: true })).toMatchObject({ done: 0, due: 2, state: 'not-started' })
  })
})
