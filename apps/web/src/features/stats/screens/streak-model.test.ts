import { describe, expect, it } from 'vitest'

import type { StreakCalendarData } from '../data/study-streak'
import type { DayActivity } from '../domain/streak-calendar'
import { studyStreakOf } from '../domain/study-streak'

import { moveDay, streakModel } from './streak-model'

const TODAY = '2026-12-09'

function data(days: Record<string, Partial<DayActivity>>): StreakCalendarData {
  const activity = new Map(Object.entries(days).map(([day, value]) => [day, { answers: 0, studyMs: 0, exam: false, ...value }]))
  const studied = [...activity].filter(([, value]) => value.answers > 0 || value.exam).map(([day]) => day)
  return { streak: studyStreakOf(studied, TODAY), activity, firstStudyDay: studied.length === 0 ? null : [...studied].sort()[0]! }
}

const december = { year: 2026, month: 11 }

describe('streakModel (S38, SCR-C-STREAK; BUSINESS_RULES §6f)', () => {
  const read = data({
    '2026-11-30': { answers: 4 },
    '2026-12-01': { answers: 12, studyMs: 9 * 60_000 },
    '2026-12-02': { exam: true },
    '2026-12-08': { answers: 3 },
    '2026-12-09': { answers: 20, studyMs: 18 * 60_000, exam: true },
    '2026-12-05': { answers: 0, studyMs: 60_000 },
  })

  it('reads the three figures: the current streak, the record and the study days of the month shown (ST-C-STREAK-LOADED)', () => {
    const model = streakModel(read, december, TODAY, TODAY)
    expect(model.figures).toEqual({ current: 2, longest: 3, inMonth: 4, month: 12 })
    expect(streakModel(read, { year: 2026, month: 10 }, '2026-11-30', TODAY).figures.inMonth).toBe(1)
  })

  it('lays the month out Monday first, a day with app time only is not a study day, a day to come is marked', () => {
    const model = streakModel(read, december, TODAY, TODAY)
    const days = model.weeks.flat().filter((day) => day !== null)
    expect(model.weeks[0]![0]).toBeNull()
    expect(days.find((day) => day.day === '2026-12-02')).toMatchObject({ studied: true, exam: true })
    expect(days.find((day) => day.day === '2026-12-05')).toMatchObject({ studied: false })
    expect(days.find((day) => day.day === '2026-12-10')).toMatchObject({ future: true })
  })

  it('goes back to the month of the first study day and forward to this month, not beyond (ACT-C-STREAK-PREV, ACT-C-STREAK-NEXT)', () => {
    expect(streakModel(read, december, TODAY, TODAY)).toMatchObject({ canPrevious: true, canNext: false })
    expect(streakModel(read, { year: 2026, month: 10 }, '2026-11-30', TODAY)).toMatchObject({ canPrevious: false, canNext: true })
    expect(streakModel(data({}), december, TODAY, TODAY)).toMatchObject({ canPrevious: false, canNext: false })
  })

  it('details the chosen day: answers, minutes, exam and the run it belongs to (ST-C-STREAK-DAY-DETAIL)', () => {
    expect(streakModel(read, december, '2026-12-09', TODAY).detail).toEqual({
      day: '2026-12-09',
      today: true,
      studied: { answers: 20, minutes: 18, exam: true, run: { first: '2026-12-08', last: '2026-12-09', days: 2 } },
    })
    expect(streakModel(read, december, '2026-12-05', TODAY).detail).toEqual({ day: '2026-12-05', today: false, studied: null })
  })
})

describe('moveDay (ACT-C-STREAK-KEYS)', () => {
  it('moves by a day or a week inside the month and stops at its edges and at today', () => {
    expect(moveDay('2026-12-09', 'ArrowLeft', december, TODAY)).toBe('2026-12-08')
    expect(moveDay('2026-12-01', 'ArrowDown', december, TODAY)).toBe('2026-12-08')
    expect(moveDay('2026-12-08', 'ArrowDown', december, TODAY)).toBe('2026-12-08')
    expect(moveDay('2026-12-08', 'ArrowUp', december, TODAY)).toBe('2026-12-01')
    expect(moveDay('2026-12-01', 'ArrowUp', december, TODAY)).toBe('2026-12-01')
    expect(moveDay('2026-12-09', 'ArrowRight', december, TODAY)).toBe('2026-12-09')
    expect(moveDay('2026-12-09', 'Home', december, TODAY)).toBe('2026-12-01')
    expect(moveDay('2026-12-01', 'End', december, TODAY)).toBe('2026-12-09')
    expect(moveDay('2026-11-29', 'End', { year: 2026, month: 10 }, TODAY)).toBe('2026-11-30')
    expect(moveDay('2026-12-09', 'Tab', december, TODAY)).toBeNull()
  })
})
