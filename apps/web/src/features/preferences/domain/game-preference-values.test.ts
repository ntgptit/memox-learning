import { describe, expect, it } from 'vitest'

import { isCaseSensitiveByLanguage, isFillCaseMode, isFillSeparators, isRecallTimerSeconds, RECALL_TIMER_CHOICES, readRecallTimerSeconds } from './game-preference-values'

describe('game preference values', () => {
  it('validates stored game values', () => {
    expect([1, 5, 7, 60, 600].every(isRecallTimerSeconds)).toBe(true)
    expect([0, -1, 1.5, '10', null].some(isRecallTimerSeconds)).toBe(false)
    expect(RECALL_TIMER_CHOICES).not.toContain(0)
    expect(isFillSeparators([])).toBe(true)
    expect(isFillSeparators([',', ';'])).toBe(true)
    expect([[',', ','], ['/'], 'x', null].some(isFillSeparators)).toBe(false)
    expect(['auto', 'sensitive', 'insensitive'].every(isFillCaseMode)).toBe(true)
    expect(isFillCaseMode('yes')).toBe(false)
  })

  it('reads a stored 0 timer as the default and validates the per-language case choice (Q-B6)', () => {
    expect(readRecallTimerSeconds(0)).toBe(10)
    expect(readRecallTimerSeconds(3)).toBe(3)
    expect(isCaseSensitiveByLanguage({})).toBe(true)
    expect(isCaseSensitiveByLanguage({ de: true, en: false })).toBe(true)
    expect([{ de: 'yes' }, [], null, 'de'].some(isCaseSensitiveByLanguage)).toBe(false)
  })
})
