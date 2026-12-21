import type { SqlDatabase } from '@/shared/lib/sql-database'

import { selectDistinctCardsOfDay } from './statements'

export const TODAY_CARDS_TABLES = ['study_days', 'study_day_pair_stats', 'study_day_cards'] as const

export async function readCardsStudiedOnDay(database: SqlDatabase, day: string): Promise<number> {
  const row = await database.getOptional<{ card_count: number }>(selectDistinctCardsOfDay.sql, [day])
  return Number(row?.card_count ?? 0)
}
