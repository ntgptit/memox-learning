import { describe, expect, it } from 'vitest'

import { draftFromPreferences, missingChoices, settingsOf, type StartDraft, type StartPreferences } from './start-settings'

const UNCHOSEN: StartPreferences = { startMode: null, practiceTimed: null, practiceAutoSubmit: null, practiceCheckEach: null, strictAudio: false, autoAdvance: false }
const TEST_EXAM = [
  { mode: 'mock' as const, skill: null },
  { mode: 'mock' as const, skill: 'reading' as const },
  { mode: 'practice' as const, skill: 'reading' as const },
]
const PRACTICE_EXAM = [{ mode: 'practice' as const, skill: 'reading' as const }, { mode: 'practice' as const, skill: 'listening' as const }]

const draft = (change: Partial<StartDraft>): StartDraft => ({ mode: 'practice', skill: 'reading', timed: false, autoSubmit: false, checkEach: false, strictAudio: false, autoAdvance: false, ...change })

describe('draftFromPreferences', () => {
  it('picks no mode and leaves every switch off for an account that never chose', () => {
    expect(draftFromPreferences(UNCHOSEN, TEST_EXAM, null)).toMatchObject({ mode: null, timed: false, autoSubmit: false, checkEach: false })
  })

  it('takes the only mode of an exam whatever the account chose last', () => {
    expect(draftFromPreferences({ ...UNCHOSEN, startMode: 'mock' }, PRACTICE_EXAM, null)).toMatchObject({ mode: 'practice', skill: 'reading' })
  })

  it('fills the last choices of the account and the part the learner pressed', () => {
    const prefs = { ...UNCHOSEN, startMode: 'practice' as const, practiceTimed: true, practiceAutoSubmit: false, practiceCheckEach: true, autoAdvance: true }
    expect(draftFromPreferences(prefs, PRACTICE_EXAM, { mode: 'practice', skill: 'listening' })).toEqual({
      mode: 'practice',
      skill: 'listening',
      timed: true,
      autoSubmit: false,
      checkEach: true,
      strictAudio: false,
      autoAdvance: true,
    })
  })

  it('opens on the mode and part of the button the learner pressed', () => {
    expect(draftFromPreferences({ ...UNCHOSEN, startMode: 'practice' }, TEST_EXAM, { mode: 'mock', skill: null })).toMatchObject({ mode: 'mock', skill: null })
  })
})

describe('missingChoices', () => {
  it('asks for the mode first', () => {
    expect(missingChoices(draft({ mode: null }))).toEqual(['mode'])
  })

  it('asks nothing more once practice is chosen, the switches always have a value', () => {
    expect(missingChoices(draft({}))).toEqual([])
    expect(missingChoices(draft({ timed: true }))).toEqual([])
  })

  it('asks nothing more for the exam room', () => {
    expect(missingChoices(draft({ mode: 'mock', skill: null }))).toEqual([])
  })
})

describe('settingsOf', () => {
  it('keeps the practice choices and leaves strict audio off for practice', () => {
    expect(settingsOf(draft({ timed: true, autoSubmit: true, checkEach: false, strictAudio: true }))).toEqual({
      strictAudio: false,
      practice: { timed: true, autoSubmit: true, checkEach: false },
    })
  })

  it('drops time up when untimed, and keeps only strict audio for the exam room', () => {
    expect(settingsOf(draft({ timed: false, autoSubmit: true, checkEach: true })).practice).toEqual({ timed: false, autoSubmit: false, checkEach: true })
    expect(settingsOf(draft({ mode: 'mock', skill: null, strictAudio: true, timed: true }))).toEqual({ strictAudio: true, practice: null })
  })
})
