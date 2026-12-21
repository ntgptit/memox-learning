import { describe, expect, it } from 'vitest'

import { isFillAnswerCorrect } from './fill-answer'
import { DEFAULT_GAME_OPTIONS, gameOptions } from './game-options'

describe('game options', () => {
  it('defaults to a 10 second countdown, comma and semicolon, German-only case', () => {
    expect(DEFAULT_GAME_OPTIONS).toEqual({ recallTimerSeconds: 10, fillMatchOptions: { separators: [',', ';'] } })
  })

  it('always has a countdown: a value below 1 reads as the default (AC-D15)', () => {
    expect(gameOptions({ recallTimerSeconds: 0, fillSeparators: [] }).recallTimerSeconds).toBe(10)
    expect(gameOptions({ recallTimerSeconds: 1, fillSeparators: [] }).recallTimerSeconds).toBe(1)
    expect(gameOptions({ recallTimerSeconds: 45, fillSeparators: [] }).recallTimerSeconds).toBe(45)
  })

  it('no separator makes the whole text one answer', () => {
    const options = gameOptions({ recallTimerSeconds: 10, fillSeparators: [] })
    expect(isFillAnswerCorrect('a', 'a, b', options.fillMatchOptions)).toBe(false)
    expect(isFillAnswerCorrect('a', 'a, b', gameOptions({ recallTimerSeconds: 10, fillSeparators: [','] }).fillMatchOptions)).toBe(true)
  })

  it('carries the per-language case choice into the matching (Q-B6)', () => {
    const options = gameOptions({ recallTimerSeconds: 10, fillSeparators: [','], fillCaseByLanguage: { de: false, en: true } })
    expect(isFillAnswerCorrect('hund', 'Hund', { ...options.fillMatchOptions, lang: 'de' })).toBe(true)
    expect(isFillAnswerCorrect('run', 'Run', { ...options.fillMatchOptions, lang: 'en' })).toBe(false)
    expect(isFillAnswerCorrect('run', 'Run', { ...options.fillMatchOptions, lang: 'fr' })).toBe(true)
  })
})
