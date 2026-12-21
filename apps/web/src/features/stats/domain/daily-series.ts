import { addDays } from 'date-fns/addDays'
import { format } from 'date-fns/format'
import { parseISO } from 'date-fns/parseISO'

import { answerQuality } from './day-card-status'

export interface DayTotals {
  rightCount: number
  wrongCount: number
  rightRepeatCount: number
  wrongRepeatCount: number
  learningMs: number
  repeatingMs: number
  totalMs: number
  learningCards: number
  learnedCards: number
  repeatedCards: number
  addedCards: number
}

export interface DayPoint extends DayTotals {
  day: string
  quality: number
}

export const EMPTY_DAY: DayTotals = {
  rightCount: 0,
  wrongCount: 0,
  rightRepeatCount: 0,
  wrongRepeatCount: 0,
  learningMs: 0,
  repeatingMs: 0,
  totalMs: 0,
  learningCards: 0,
  learnedCards: 0,
  repeatedCards: 0,
  addedCards: 0,
}

export function dayRange(from: string, to: string): string[] {
  const days: string[] = []
  for (let day = parseISO(from); format(day, 'yyyy-MM-dd') <= to; day = addDays(day, 1)) {
    days.push(format(day, 'yyyy-MM-dd'))
  }
  return days
}

export function buildDailySeries(from: string, to: string, totals: ReadonlyMap<string, Partial<DayTotals>>): DayPoint[] {
  return dayRange(from, to).map((day) => {
    const value = { ...EMPTY_DAY, ...totals.get(day) }
    const right = value.rightCount + value.rightRepeatCount
    const wrong = value.wrongCount + value.wrongRepeatCount
    return { day, ...value, quality: answerQuality(right, wrong) }
  })
}

export function studyStreak(series: readonly DayPoint[]): number {
  const answered = (point: DayPoint) => point.rightCount + point.wrongCount + point.rightRepeatCount + point.wrongRepeatCount > 0
  let index = series.length - 1
  if (index >= 0 && !answered(series[index] as DayPoint)) index -= 1
  let streak = 0
  while (index >= 0 && answered(series[index] as DayPoint)) {
    streak += 1
    index -= 1
  }
  return streak
}
