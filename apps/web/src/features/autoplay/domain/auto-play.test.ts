import { describe, expect, it } from 'vitest'

import { isPauseMs } from '@/features/preferences/domain/game-preference-values'

import { nextCardIndex, PAUSE_CHOICES } from './auto-play'

describe('auto play', () => {
  it('goes round the cards when it repeats, and ends after the last card when it does not', () => {
    expect([0, 1, 2].map((index) => nextCardIndex(index, 3, true))).toEqual([1, 2, 0])
    expect([0, 1, 2].map((index) => nextCardIndex(index, 3, false))).toEqual([1, 2, null])
    expect(nextCardIndex(0, 1, true)).toBe(0)
    expect(nextCardIndex(0, 1, false)).toBeNull()
    expect(nextCardIndex(0, 0, true)).toBeNull()
  })

  it('accepts pauses in half seconds from 0 to 10 seconds', () => {
    expect(PAUSE_CHOICES).toHaveLength(21)
    expect([0, 500, 2000, 10_000].every(isPauseMs)).toBe(true)
    expect([-500, 250, 10_500, 1.5, '500', null].some(isPauseMs)).toBe(false)
  })
})
