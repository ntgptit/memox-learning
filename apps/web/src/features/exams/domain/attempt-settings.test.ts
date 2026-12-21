import { describe, expect, it } from 'vitest'
import { attemptRulesOf, parseAttemptSettings, practiceClock, practiceTiming, serializeAttemptSettings } from './attempt-settings'

describe('attemptRulesOf', () => {
  it('keeps the exam room as it was: save only, deadline clock, submit at time up', () => {
    expect(attemptRulesOf({ mode: 'mock', settings: null })).toEqual({ interaction: 'save', clock: 'deadline', autoSubmit: true, strictAudio: false })
  })

  it('reads strict audio for the exam room from the attempt', () => {
    expect(attemptRulesOf({ mode: 'mock', settings: { strictAudio: true, practice: null } }).strictAudio).toBe(true)
  })

  it('treats a practice attempt made before settings as untimed with a check per question', () => {
    expect(attemptRulesOf({ mode: 'practice', settings: null })).toEqual({ interaction: 'check', clock: 'none', autoSubmit: false, strictAudio: false })
  })

  it('counts down and saves only when the learner chose the real time and no check', () => {
    const settings = { strictAudio: false, practice: { timed: true, autoSubmit: false, checkEach: false } }
    expect(attemptRulesOf({ mode: 'practice', settings })).toEqual({ interaction: 'save', clock: 'countdown', autoSubmit: false, strictAudio: false })
  })

  it('submits a timed practice at time up only when chosen', () => {
    const settings = { strictAudio: false, practice: { timed: true, autoSubmit: true, checkEach: true } }
    expect(attemptRulesOf({ mode: 'practice', settings })).toMatchObject({ clock: 'countdown', autoSubmit: true, interaction: 'check' })
  })

  it('ignores auto submit on an untimed practice', () => {
    const settings = { strictAudio: false, practice: { timed: false, autoSubmit: true, checkEach: true } }
    expect(attemptRulesOf({ mode: 'practice', settings })).toMatchObject({ clock: 'none', autoSubmit: false })
  })

  it('never applies strict audio to practice', () => {
    const settings = { strictAudio: true, practice: { timed: false, autoSubmit: false, checkEach: true } }
    expect(attemptRulesOf({ mode: 'practice', settings }).strictAudio).toBe(false)
  })
})

describe('practiceClock', () => {
  it('shows the time left inside the limit', () => {
    expect(practiceClock(60000, 45000)).toEqual({ remainingMs: 15000, overtimeMs: 0 })
  })

  it('shows the time over once the limit has passed', () => {
    expect(practiceClock(60000, 72000)).toEqual({ remainingMs: 0, overtimeMs: 12000 })
  })
})

describe('attempt settings text', () => {
  it('round-trips through the snake_case text the attempt row keeps', () => {
    const settings = { strictAudio: false, practice: { timed: true, autoSubmit: false, checkEach: true } }
    const text = serializeAttemptSettings(settings)
    expect(JSON.parse(text)).toEqual({ timed: true, auto_submit: false, check_each: true, strict_audio: false })
    expect(parseAttemptSettings(text)).toEqual(settings)
  })

  it('keeps an exam room setting without practice choices', () => {
    const text = serializeAttemptSettings({ strictAudio: true, practice: null })
    expect(JSON.parse(text)).toEqual({ strict_audio: true })
    expect(parseAttemptSettings(text)).toEqual({ strictAudio: true, practice: null })
  })

  it('drops unknown keys and reads an already parsed object', () => {
    expect(parseAttemptSettings({ timed: false, auto_submit: false, check_each: false, strict_audio: false, extra: 1 })).toEqual({
      strictAudio: false,
      practice: { timed: false, autoSubmit: false, checkEach: false },
    })
  })

  it('returns null for anything that is not an object', () => {
    expect(parseAttemptSettings(null)).toBeNull()
    expect(parseAttemptSettings('[1]')).toBeNull()
    expect(parseAttemptSettings('{broken')).toBeNull()
    expect(parseAttemptSettings(3)).toBeNull()
  })
})

describe('practiceTiming', () => {
  const timed = { strictAudio: false, practice: { timed: true, autoSubmit: false, checkEach: true } }

  it('says how long a timed practice went over its time', () => {
    expect(practiceTiming({ mode: 'practice', settings: timed, activeMs: 72_000, timeLimitMs: 60_000 })).toEqual({ overtimeMs: 12_000 })
    expect(practiceTiming({ mode: 'practice', settings: timed, activeMs: 45_000, timeLimitMs: 60_000 })).toEqual({ overtimeMs: 0 })
  })

  it('has nothing to say for an untimed practice or the exam room', () => {
    expect(practiceTiming({ mode: 'practice', settings: { ...timed, practice: { ...timed.practice, timed: false } }, activeMs: 72_000, timeLimitMs: null })).toBeNull()
    expect(practiceTiming({ mode: 'mock', settings: null, activeMs: 0, timeLimitMs: null })).toBeNull()
    expect(practiceTiming({ mode: 'practice', settings: timed, activeMs: 1_000, timeLimitMs: null })).toBeNull()
  })
})
