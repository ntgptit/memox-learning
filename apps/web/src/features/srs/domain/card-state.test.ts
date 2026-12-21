import { describe, expect, it } from 'vitest'

import { MS_PER_DAY } from '@/shared/lib/dates'

import type { SrsBoxPosition } from './box-position'
import { cardStage, dueAt, isDue, type CardSrsState } from './card-state'

const now = new Date('2026-11-10T12:00:00.000Z')

function state(overrides: Partial<CardSrsState>): CardSrsState {
  return {
    isExcluded: false,
    boxPosition: 1,
    reviewIntervalMs: MS_PER_DAY,
    progressPercent: 12,
    lastAnsweredAt: '2026-11-09T12:00:00.000Z',
    ...overrides,
  }
}

describe('cardStage (BUSINESS_RULES §1.2)', () => {
  it.each<[Partial<CardSrsState>, string]>([
    [{ boxPosition: 0 }, 'new'],
    [{ boxPosition: 4 }, 'learning'],
    [{ boxPosition: 100 }, 'learned'],
    [{ boxPosition: null }, 'unboxed'],
    [{ isExcluded: true, boxPosition: 0 }, 'excluded'],
  ])('%o -> %s', (overrides, stage) => {
    expect(cardStage(state(overrides))).toBe(stage)
  })
})

describe('isDue (BUSINESS_RULES §1.3)', () => {
  it('is due exactly when the interval has elapsed (equality counts)', () => {
    expect(isDue(state({}), now)).toBe(true)
    expect(isDue(state({ lastAnsweredAt: '2026-11-09T12:00:00.001Z' }), now)).toBe(false)
  })

  it('is not due when the clock was set back', () => {
    expect(isDue(state({ lastAnsweredAt: '2026-11-11T00:00:00.000Z', reviewIntervalMs: 0 }), now)).toBe(false)
  })

  it.each<SrsBoxPosition | null>([0, 100, null])('is never due in box %p', (boxPosition) => {
    expect(isDue(state({ boxPosition, lastAnsweredAt: '2020-01-01T00:00:00.000Z' }), now)).toBe(false)
  })

  it('is never due when excluded', () => {
    expect(isDue(state({ isExcluded: true, lastAnsweredAt: '2020-01-01T00:00:00.000Z' }), now)).toBe(false)
  })
})

describe('dueAt', () => {
  it('is the answer time plus the box interval for learning cards', () => {
    expect(dueAt(state({}))?.toISOString()).toBe('2026-11-10T12:00:00.000Z')
    expect(isDue(state({}), now)).toBe(true)
  })

  it('is null for cards that never come due', () => {
    expect(dueAt(state({ boxPosition: 0 }))).toBeNull()
    expect(dueAt(state({ boxPosition: 100 }))).toBeNull()
    expect(dueAt(state({ isExcluded: true }))).toBeNull()
    expect(dueAt(state({ boxPosition: null }))).toBeNull()
  })
})
