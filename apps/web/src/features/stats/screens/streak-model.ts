import { addDays } from 'date-fns/addDays'
import { format } from 'date-fns/format'
import { parseISO } from 'date-fns/parseISO'

import type { StreakCalendarData } from '../data/study-streak'
import { compareMonths, isStudyDay, monthOf, monthWeeks, runAround, studyDaysIn, type CalendarMonth, type CalendarWeek } from '../domain/streak-calendar'
import { studyMinutes } from '../domain/stats-period'
import { EMPTY_DAY } from '../domain/daily-series'

export interface StreakDayDetail {
  day: string
  today: boolean
  studied: { answers: number; minutes: number; exam: boolean; run: { first: string; last: string; days: number } } | null
}

export interface StreakModel {
  figures: { current: number; longest: number; inMonth: number; month: number }
  month: CalendarMonth
  weeks: CalendarWeek[]
  canPrevious: boolean
  canNext: boolean
  detail: StreakDayDetail
}

const keyOf = (date: Date) => format(date, 'yyyy-MM-dd')

export function streakModel(data: StreakCalendarData, month: CalendarMonth, selected: string, today: string): StreakModel {
  const first = monthOf(data.firstStudyDay ?? today)
  const activity = data.activity.get(selected)
  const run = runAround(selected, data.activity)
  return {
    figures: { current: data.streak.current, longest: data.streak.longest, inMonth: studyDaysIn(month, data.activity), month: month.month + 1 },
    month,
    weeks: monthWeeks(month, data.activity, today),
    canPrevious: compareMonths(month, first) > 0,
    canNext: compareMonths(month, monthOf(today)) < 0,
    detail: {
      day: selected,
      today: selected === today,
      studied:
        activity === undefined || run === null || !isStudyDay(activity)
          ? null
          : { answers: activity.answers, minutes: studyMinutes({ ...EMPTY_DAY, learningMs: activity.studyMs }), exam: activity.exam, run },
    },
  }
}

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }

export function moveDay(day: string, key: string, month: CalendarMonth, today: string): string | null {
  const firstDay = keyOf(new Date(month.year, month.month, 1))
  const monthEnd = keyOf(new Date(month.year, month.month + 1, 0))
  const lastDay = monthEnd < today ? monthEnd : today
  const clamp = (value: string) => (value < firstDay ? day : value > lastDay ? day : value)
  if (key === 'Home') return firstDay
  if (key === 'End') return lastDay
  const step = STEPS[key]
  return step === undefined ? null : clamp(keyOf(addDays(parseISO(day), step)))
}
