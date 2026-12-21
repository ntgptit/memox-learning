import type { SqlDatabase } from '@/shared/lib/sql-database'

import { StatsRepository } from './stats-repository'

export const STUDY_MS_TABLES = ['study_days', 'study_day_pair_stats'] as const

export async function readStudyMs(database: SqlDatabase, from: string, to: string): Promise<{ day: string; ms: number }[]> {
  const days = await new StatsRepository(database).daily(from, to)
  return days.map((day) => ({ day: day.day, ms: day.learningMs + day.repeatingMs }))
}
