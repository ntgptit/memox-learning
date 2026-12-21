import { describe, expect, it } from 'vitest'

import { clampSlide, deckBarPercent, dragOffset, isDueSoon, keySlideStep, settledSlide } from './next-carousel'

describe('keySlideStep', () => {
  it('moves back with ← and on with → in a left-to-right page', () => {
    expect(keySlideStep('ArrowLeft', 'ltr')).toBe(-1)
    expect(keySlideStep('ArrowRight', 'ltr')).toBe(1)
  })

  it('follows the reading direction in a right-to-left page', () => {
    expect(keySlideStep('ArrowLeft', 'rtl')).toBe(1)
    expect(keySlideStep('ArrowRight', 'rtl')).toBe(-1)
  })

  it('ignores every other key', () => {
    for (const key of ['ArrowUp', 'ArrowDown', 'Enter', ' ', 'Tab', 'Home']) expect(keySlideStep(key, 'ltr')).toBe(0)
  })
})

describe('clampSlide', () => {
  it('keeps the index inside the slides', () => {
    expect(clampSlide(-1, 4)).toBe(0)
    expect(clampSlide(4, 4)).toBe(3)
    expect(clampSlide(2, 4)).toBe(2)
  })

  it('stays on 0 when there is no slide', () => {
    expect(clampSlide(3, 0)).toBe(0)
  })
})

describe('settledSlide', () => {
  const base = { index: 1, count: 4, width: 400, velocity: 0, direction: 'ltr' as const }

  it('stays when the drag is short and slow', () => {
    expect(settledSlide({ ...base, offset: 60 })).toBe(1)
    expect(settledSlide({ ...base, offset: -60 })).toBe(1)
  })

  it('goes back after a long drag towards the end side (the finger moves right), on after one towards the start side', () => {
    expect(settledSlide({ ...base, offset: 120 })).toBe(0)
    expect(settledSlide({ ...base, offset: -120 })).toBe(2)
  })

  it('takes a quick flick as a move even when it is short', () => {
    expect(settledSlide({ ...base, offset: -20, velocity: -900 })).toBe(2)
    expect(settledSlide({ ...base, offset: 20, velocity: 900 })).toBe(0)
  })

  it('does not move against the drag when the flick and the drag disagree', () => {
    expect(settledSlide({ ...base, offset: 30, velocity: -900 })).toBe(1)
  })

  it('never leaves the first or the last slide', () => {
    expect(settledSlide({ ...base, index: 0, offset: 300 })).toBe(0)
    expect(settledSlide({ ...base, index: 3, offset: -300 })).toBe(3)
  })

  it('mirrors the drag in a right-to-left page', () => {
    expect(settledSlide({ ...base, direction: 'rtl', offset: 120 })).toBe(2)
    expect(settledSlide({ ...base, direction: 'rtl', offset: -120 })).toBe(0)
  })
})

describe('dragOffset', () => {
  it('follows the finger between the slides', () => {
    expect(dragOffset({ offset: 80, index: 1, count: 3, direction: 'ltr' })).toBe(80)
    expect(dragOffset({ offset: -80, index: 1, count: 3, direction: 'ltr' })).toBe(-80)
  })

  it('resists past the first and the last slide', () => {
    expect(dragOffset({ offset: 90, index: 0, count: 3, direction: 'ltr' })).toBe(30)
    expect(dragOffset({ offset: -90, index: 2, count: 3, direction: 'ltr' })).toBe(-30)
    expect(dragOffset({ offset: -90, index: 0, count: 3, direction: 'rtl' })).toBe(-30)
  })
})

describe('deckBarPercent', () => {
  it('measures a deck against the deck with the most cards', () => {
    expect(deckBarPercent(6, 6)).toBe(100)
    expect(deckBarPercent(3, 6)).toBe(50)
  })

  it('draws nothing when there is nothing to compare with', () => {
    expect(deckBarPercent(0, 0)).toBe(0)
    expect(deckBarPercent(-2, 6)).toBe(0)
  })
})

describe('isDueSoon', () => {
  const now = new Date('2026-12-09T10:00:00Z')

  it('is soon within a day, and once past due', () => {
    expect(isDueSoon('2026-12-09T21:00:00Z', now)).toBe(true)
    expect(isDueSoon('2026-12-09T09:00:00Z', now)).toBe(true)
  })

  it('is not soon a day or more away, or without a due date', () => {
    expect(isDueSoon('2026-12-10T10:00:00Z', now)).toBe(false)
    expect(isDueSoon(null, now)).toBe(false)
  })
})
