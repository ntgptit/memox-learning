import { useState } from 'react'

import { readStudyStreak, STUDY_STREAK_TABLES, type StreakWeekDay } from '@/features/stats'
import { useLiveRead, type TableChangeSource } from '@/shared/hooks/use-live-read'
import type { SqlDatabase } from '@/shared/lib/sql-database'

export interface RoundStreak {
  days: number | null
  week: readonly StreakWeekDay[] | null
}

export function useRoundStreak(database: (SqlDatabase & TableChangeSource) | null, inRound: boolean): RoundStreak {
  const read = useLiveRead(database, (db) => readStudyStreak(db, new Date()), STUDY_STREAK_TABLES)
  const streak = read.status === 'ready' ? read.data : null
  const studiedDay = streak?.week.find((day) => day.today && day.studied)?.day ?? null
  const [atStart, setAtStart] = useState<{ studiedDay: string | null } | null>(null)
  if (streak !== null && (atStart === null || (!inRound && atStart.studiedDay !== studiedDay))) setAtStart({ studiedDay })
  const madeStudyDay = atStart !== null && studiedDay !== null && atStart.studiedDay !== studiedDay
  return { days: streak?.current ?? null, week: streak !== null && madeStudyDay ? streak.week : null }
}
