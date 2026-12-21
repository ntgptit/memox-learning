import { describe, expect, it } from 'vitest'

import { answerQuality, dayCardStatus, languagePair } from './day-card-status'

describe('dayCardStatus (BR-STAT-01 … 03)', () => {
  it.each([
    [100, 100, true, true, 'repeated'],
    [100, 1, false, true, 'learning'],
    [7, 100, true, true, 'learned'],
    [0, 100, true, false, 'learned'],
    [3, 4, true, true, 'repeated'],
    [3, 4, true, false, 'learning'],
    [3, 1, false, true, 'learning'],
    [0, 1, true, true, 'learning'],
    [null, 1, true, true, 'learning'],
  ] as const)('box %s → %s (correct=%s, repeat mode=%s) is %s', (before, after, correct, countsAsRepeat, expected) => {
    expect(dayCardStatus({ before, after, correct, countsAsRepeat })).toBe(expected)
  })
})

describe('languagePair', () => {
  it('orders the two language ids', () => {
    expect(languagePair(5, 2)).toEqual({ lower: 2, higher: 5 })
    expect(languagePair(2, 5)).toEqual({ lower: 2, higher: 5 })
    expect(languagePair(3, 3)).toEqual({ lower: 3, higher: 3 })
  })
})

describe('answerQuality', () => {
  it('is 100 % before any answer, otherwise right share', () => {
    expect(answerQuality(0, 0)).toBe(1)
    expect(answerQuality(3, 1)).toBe(0.75)
  })
})
