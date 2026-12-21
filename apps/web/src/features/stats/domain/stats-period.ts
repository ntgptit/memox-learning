import { addDays } from 'date-fns/addDays'
import { format } from 'date-fns/format'

import { MS_PER_MINUTE } from '@/shared/lib/dates'

import { answerQuality } from './day-card-status'
import { EMPTY_DAY, type DayPoint, type DayTotals } from './daily-series'

export const STATS_PERIODS = [1, 2, 4, 12] as const
export type StatsPeriod = (typeof STATS_PERIODS)[number]
export const DEFAULT_STATS_PERIOD: StatsPeriod = 2
export const ALL_PAIRS = 'all'

const DAYS_PER_WEEK = 7
const DAY_KEY = 'yyyy-MM-dd'

export interface PeriodRange {
  from: string
  to: string
  previousFrom: string
  previousTo: string
}

export function periodRange(weeks: StatsPeriod, today: Date): PeriodRange {
  const length = weeks * DAYS_PER_WEEK
  const first = addDays(today, -(length - 1))
  return {
    from: format(first, DAY_KEY),
    to: format(today, DAY_KEY),
    previousFrom: format(addDays(first, -length), DAY_KEY),
    previousTo: format(addDays(first, -1), DAY_KEY),
  }
}

export type BucketUnit = 'day' | 'week'

export function bucketUnit(weeks: StatsPeriod): BucketUnit {
  return weeks <= 2 ? 'day' : 'week'
}

export interface StatsBucket {
  key: string
  start: string
  end: string
  totals: DayTotals
}

export function sumTotals(points: readonly DayTotals[]): DayTotals {
  const sum: DayTotals = { ...EMPTY_DAY }
  for (const point of points) {
    for (const field of Object.keys(sum) as (keyof DayTotals)[]) sum[field] += point[field]
  }
  return sum
}

export function periodBuckets(weeks: StatsPeriod, series: readonly DayPoint[]): StatsBucket[] {
  const size = bucketUnit(weeks) === 'day' ? 1 : DAYS_PER_WEEK
  const buckets: StatsBucket[] = []
  for (let index = 0; index < series.length; index += size) {
    const days = series.slice(index, index + size)
    const first = days[0] as DayPoint
    buckets.push({ key: first.day, start: first.day, end: (days.at(-1) as DayPoint).day, totals: sumTotals(days) })
  }
  return buckets
}

export function studyMs(totals: DayTotals): number {
  return totals.learningMs + totals.repeatingMs
}

export function studyMinutes(totals: DayTotals): number {
  return Math.round(studyMs(totals) / MS_PER_MINUTE)
}

export function studyTimeParts(ms: number): { hours: number; minutes: number } {
  const total = Math.max(0, Math.round(ms / MS_PER_MINUTE))
  return { hours: Math.floor(total / 60), minutes: total % 60 }
}

export function reviewAnswerCount(totals: DayTotals): number {
  return totals.rightRepeatCount + totals.wrongRepeatCount
}

export function reviewQuality(totals: DayTotals): number | null {
  const all = reviewAnswerCount(totals)
  return all === 0 ? null : answerQuality(totals.rightRepeatCount, totals.wrongRepeatCount)
}

export function periodChange(current: number, previous: number): number | null {
  if (previous === 0) return null
  return (current - previous) / previous
}

export function axisMax(value: number): number {
  if (value <= 2) return 2
  const power = 10 ** Math.floor(Math.log10(value))
  const steps = power >= 10 ? [1, 1.2, 1.4, 1.6, 1.8, 2, 3, 4, 5, 6, 8, 10] : [2, 4, 6, 8, 10]
  const step = steps.find((factor) => factor * power >= value) ?? 10
  return Math.round(step * power)
}
