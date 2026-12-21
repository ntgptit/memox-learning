import { MS_PER_DAY, MS_PER_MINUTE } from '@/shared/lib/dates'

import { SRS_MAX_LEARNING_POSITION, type SrsLearningPosition } from './box-position'

export const MIN_INTERVAL_MS = MS_PER_MINUTE
export const MAX_INTERVAL_MS = 240 * MS_PER_DAY
export const MIN_INTERVAL_DAYS = 1
export const MAX_INTERVAL_DAYS = 240

export function daysToMs(days: number): number {
  return days * MS_PER_DAY
}

export function msToDays(ms: number): number {
  return Math.max(MIN_INTERVAL_DAYS, Math.ceil(ms / MS_PER_DAY))
}

export type IntervalIssue = 'not_integer' | 'below_minimum' | 'above_maximum' | 'not_after_previous' | 'not_before_next'

export function intervalRange(intervals: Readonly<Record<SrsLearningPosition, number>>, position: SrsLearningPosition): { min: number; max: number } {
  const previous = position > 1 ? intervals[(position - 1) as SrsLearningPosition] + 1 : MIN_INTERVAL_MS
  const next = position < SRS_MAX_LEARNING_POSITION ? intervals[(position + 1) as SrsLearningPosition] - 1 : MAX_INTERVAL_MS
  return { min: Math.max(previous, MIN_INTERVAL_MS), max: Math.min(next, MAX_INTERVAL_MS) }
}

export function validateIntervals(intervals: Readonly<Record<SrsLearningPosition, number>>): Partial<Record<SrsLearningPosition, IntervalIssue>> {
  const issues: Partial<Record<SrsLearningPosition, IntervalIssue>> = {}
  for (let position = 1 as SrsLearningPosition; position <= SRS_MAX_LEARNING_POSITION; position = (position + 1) as SrsLearningPosition) {
    const value = intervals[position]
    if (!Number.isInteger(value)) issues[position] = 'not_integer'
    else if (value < MIN_INTERVAL_MS) issues[position] = 'below_minimum'
    else if (value > MAX_INTERVAL_MS) issues[position] = 'above_maximum'
    else if (position > 1 && value <= intervals[(position - 1) as SrsLearningPosition]) issues[position] = 'not_after_previous'
    else if (position < SRS_MAX_LEARNING_POSITION && value >= intervals[(position + 1) as SrsLearningPosition]) issues[position] = 'not_before_next'
  }
  return issues
}
