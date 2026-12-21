import { readStudyStreak, STUDY_STREAK_TABLES } from '@/features/stats'
import { useLiveRead, type TableChangeSource } from '@/shared/hooks/use-live-read'
import type { SqlDatabase } from '@/shared/lib/sql-database'

export function useStreakDays(database: (SqlDatabase & TableChangeSource) | null): number | null {
  const read = useLiveRead(database, async (db) => (await readStudyStreak(db, new Date())).current, STUDY_STREAK_TABLES)
  return read.status === 'ready' ? read.data : null
}
