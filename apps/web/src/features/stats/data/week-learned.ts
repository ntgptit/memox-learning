import type { SqlDatabase } from '@/shared/lib/sql-database'

import { periodRange } from '../domain/stats-period'
import { StatsRepository } from './stats-repository'

export const WEEK_LEARNED_TABLES = ['study_days', 'study_day_pair_stats', 'study_day_cards'] as const

export interface HomeWeekDay {
  day: string
  learnedCards: number
}

export interface HomeWeekProgress {
  total: number
  days: HomeWeekDay[]
}

export async function readHomeWeekProgress(database: SqlDatabase, today: Date): Promise<HomeWeekProgress> {
  const range = periodRange(1, today)
  const points = await new StatsRepository(database).daily(range.from, range.to)
  const days = points.map(({ day, learnedCards }) => ({ day, learnedCards }))
  return { total: days.reduce((sum, day) => sum + day.learnedCards, 0), days }
}

export async function readWeekLearned(database: SqlDatabase, today: Date): Promise<number> {
  return (await readHomeWeekProgress(database, today)).total
}
