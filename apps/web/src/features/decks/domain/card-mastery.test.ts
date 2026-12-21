import { describe, expect, it } from 'vitest'

import { cardMasteryPercent } from './card-mastery'

describe('cardMasteryPercent', () => {
  it('is empty for a card that is new, excluded or not in a box', () => {
    expect(cardMasteryPercent(null, 0)).toBe(0)
    expect(cardMasteryPercent('new', 0)).toBe(0)
    expect(cardMasteryPercent('excluded', 5)).toBe(0)
  })

  it('grows with the box while the card is still being learned, and never fills before it is learned', () => {
    expect(cardMasteryPercent('learning', 1)).toBeLessThan(cardMasteryPercent('learning', 4))
    expect(cardMasteryPercent('late', 7)).toBeLessThan(100)
    expect(cardMasteryPercent('late', 5)).toBeGreaterThan(cardMasteryPercent('learning', 4))
  })

  it('is full for a learned card', () => {
    expect(cardMasteryPercent('learned', 100)).toBe(100)
  })

  it('reads a due card by its box like the other learning cards', () => {
    expect(cardMasteryPercent('due', 3)).toBe(cardMasteryPercent('learning', 3))
  })
})
