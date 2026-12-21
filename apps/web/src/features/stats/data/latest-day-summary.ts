import type { SqlDatabase } from '@/shared/lib/sql-database'

import type { DaySummary } from '../domain/day-summary'
import { selectLatestDaySummary } from './statements'

export const LATEST_DAY_SUMMARY_TABLES = ['study_days', 'study_day_pair_stats', 'study_day_cards'] as const

export async function readLatestDaySummary(database: SqlDatabase): Promise<DaySummary | null> {
  const row = await database.getOptional<{ day: string; total_ms: number; touched_card_count: number }>(selectLatestDaySummary.sql)
  if (row === null) return null
  return { day: row.day, totalMs: Number(row.total_ms ?? 0), touchedCardCount: Number(row.touched_card_count ?? 0) }
}
