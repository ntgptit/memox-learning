import { describe, expect, it } from 'vitest'

import { studyStreakOf } from './study-streak'

describe('studyStreakOf', () => {
  it('has no streak and an empty week before anything was answered', () => {
    const streak = studyStreakOf([], '2026-11-13')
    expect(streak.current).toBe(0)
    expect(streak.longest).toBe(0)
    expect(streak.week.map((day) => day.day)).toEqual(['2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14', '2026-11-15'])
    expect(streak.week.filter((day) => day.studied)).toEqual([])
    expect(streak.week.find((day) => day.today)?.day).toBe('2026-11-13')
  })

  it('counts the run ending today', () => {
    expect(studyStreakOf(['2026-11-11', '2026-11-12', '2026-11-13'], '2026-11-13').current).toBe(3)
  })

  it('a broken run is 0 now, while the record keeps the old run and its dates (owner 2026-11-14)', () => {
    const streak = studyStreakOf(['2026-11-08', '2026-11-09', '2026-11-10'], '2026-11-14')
    expect(streak).toMatchObject({ current: 0, longest: 3, longestRange: { from: '2026-11-08', to: '2026-11-10' }, studiedToday: false })
  })

  it('keeps yesterday’s run while today has no answer yet, and breaks it after a missed day', () => {
    expect(studyStreakOf(['2026-11-11', '2026-11-12'], '2026-11-13').current).toBe(2)
    expect(studyStreakOf(['2026-11-10', '2026-11-11'], '2026-11-13').current).toBe(0)
  })

  it('finds the longest run ever, across months, whatever the order and duplicates', () => {
    const days = ['2026-11-13', '2026-10-30', '2026-10-31', '2026-11-01', '2026-11-01', '2026-11-02', '2026-11-12']
    const streak = studyStreakOf(days, '2026-11-13')
    expect(streak.longest).toBe(4)
    expect(streak.longestRange).toEqual({ from: '2026-10-30', to: '2026-11-02' })
    expect(streak.current).toBe(2)
    expect(streak.studiedToday).toBe(true)
  })

  it('marks the studied days of the week, Monday first, Sunday today included', () => {
    const streak = studyStreakOf(['2026-11-09', '2026-11-15'], '2026-11-15')
    expect(streak.week[0]).toEqual({ day: '2026-11-09', studied: true, today: false })
    expect(streak.week[6]).toEqual({ day: '2026-11-15', studied: true, today: true })
  })
})
