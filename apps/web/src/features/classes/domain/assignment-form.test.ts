import { describe, expect, it } from 'vitest'

import { formError, initialForm, localInstant, settingsOf, upcomingDays, withMode } from './assignment-form'

describe('assignment form', () => {
  it('starts from the mode defaults and resets the attempts when the mode changes', () => {
    expect(initialForm('practice')).toMatchObject({ mode: 'practice', maxAttempts: null, opensAt: null, dueDay: null })
    const mock = withMode({ ...initialForm('practice'), dueDay: '2026-11-18' }, 'mock')
    expect(mock).toMatchObject({ mode: 'mock', maxAttempts: 1, dueDay: '2026-11-18' })
  })

  it('offers the next seven days from today, across a month end', () => {
    expect(upcomingDays(new Date(2026, 10, 28, 15))).toEqual(['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'])
  })

  it('refuses a due date in the past or not after the opening', () => {
    const now = new Date(2026, 10, 14, 10)
    expect(formError({ ...initialForm('mock'), dueDay: '2026-11-14', dueTime: '09:00' }, now)).toBe('due-past')
    expect(formError({ ...initialForm('mock'), dueDay: '2026-11-14', dueTime: '21:00', opensAt: '2026-11-14T22:00' }, now)).toBe('due-before-open')
    expect(formError({ ...initialForm('mock'), dueDay: '2026-11-14', dueTime: '21:00' }, now)).toBeNull()
    expect(formError(initialForm('practice'), now)).toBeNull()
  })

  it('sends instants and the grading policy of the mode', () => {
    const settings = settingsOf({ ...initialForm('mock'), dueDay: '2026-11-18', dueTime: '21:00' })
    expect(settings).toEqual({ opensAt: null, dueAt: localInstant('2026-11-18', '21:00').toISOString(), maxAttempts: 1, gradingPolicy: 'first' })
    expect(settingsOf(initialForm('practice'))).toEqual({ opensAt: null, dueAt: null, maxAttempts: null, gradingPolicy: 'highest' })
  })
})
