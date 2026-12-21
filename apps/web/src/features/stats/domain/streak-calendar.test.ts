import { describe, expect, it } from 'vitest'

import { compareMonths, monthWeeks, runAround, runsIn, shiftMonth, studyDaysIn, type DayActivity } from './streak-calendar'

const act = (answers: number, exam = false): DayActivity => ({ answers, studyMs: 60_000, exam })

describe('the streak calendar (BUSINESS_RULES §6f)', () => {
  const activity = new Map<string, DayActivity>([
    ['2026-11-06', act(30)],
    ['2026-11-08', act(31)],
    ['2026-11-09', act(5)],
    ['2026-11-10', act(18)],
    ['2026-11-11', act(0)],
    ['2026-11-13', act(0, true)],
  ])

  it('lays a month out Monday first, padded to whole weeks', () => {
    const weeks = monthWeeks({ year: 2026, month: 10 }, activity, '2026-11-14')
    expect(weeks).toHaveLength(6)
    expect(weeks[0]!.slice(0, 6)).toEqual([null, null, null, null, null, null])
    expect(weeks[0]![6]).toMatchObject({ day: '2026-11-01', date: 1 })
    expect(weeks[5]![0]).toMatchObject({ date: 30 })
    expect(weeks[5]!.slice(1)).toEqual([null, null, null, null, null, null])
  })

  it('marks study days, exams, today and the future; joins a run within a week only', () => {
    const days = monthWeeks({ year: 2026, month: 10 }, activity, '2026-11-14').flat().filter((day) => day !== null)
    const at = (date: number) => days.find((day) => day.date === date)!
    expect(at(8)).toMatchObject({ studied: true, joinsPrevious: false, joinsNext: false })
    expect(at(9)).toMatchObject({ studied: true, joinsPrevious: false, joinsNext: true })
    expect(at(10)).toMatchObject({ studied: true, joinsPrevious: true, joinsNext: false })
    expect(at(11).studied).toBe(false)
    expect(at(13)).toMatchObject({ studied: true, exam: true })
    expect(at(14)).toMatchObject({ today: true, future: false, studied: false })
    expect(at(15).future).toBe(true)
  })

  it('counts the study days of a month and steps across years', () => {
    expect(studyDaysIn({ year: 2026, month: 10 }, activity)).toBe(5)
    expect(studyDaysIn({ year: 2026, month: 9 }, activity)).toBe(0)
    expect(shiftMonth({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 })
    expect(shiftMonth({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 })
    expect(compareMonths({ year: 2025, month: 11 }, { year: 2026, month: 0 })).toBeLessThan(0)
  })
})

describe('runAround', () => {
  const day = { answers: 1, studyMs: 0, exam: false }
  const activity = new Map([['2026-11-08', day], ['2026-11-09', day], ['2026-11-10', day], ['2026-11-13', day]])
  it('finds the run a study day belongs to', () => {
    expect(runAround('2026-11-09', activity)).toEqual({ first: '2026-11-08', last: '2026-11-10', days: 3 })
    expect(runAround('2026-11-13', activity)).toEqual({ first: '2026-11-13', last: '2026-11-13', days: 1 })
    expect(runAround('2026-11-11', activity)).toBeNull()
  })
})

describe('runsIn', () => {
  const day = { answers: 1, studyMs: 0, exam: false }
  it('lists the runs of a month, cut at its edges', () => {
    const activity = new Map([['2026-10-31', day], ['2026-11-01', day], ['2026-11-08', day], ['2026-11-09', day], ['2026-11-30', day], ['2026-12-01', day]])
    expect(runsIn({ year: 2026, month: 10 }, activity)).toEqual([
      { first: '2026-11-01', last: '2026-11-01', days: 1 },
      { first: '2026-11-08', last: '2026-11-09', days: 2 },
      { first: '2026-11-30', last: '2026-11-30', days: 1 },
    ])
  })
})
