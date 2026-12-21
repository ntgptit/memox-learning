import { studyDayKey } from '@/shared/lib/dates'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { isStudyDay, type DayActivity } from '../domain/streak-calendar'
import { studyStreakOf, type StudyStreak } from '../domain/study-streak'
import { selectAnsweredDays, selectDayActivity, selectExamAttemptTimes } from './statements'

type AttemptTimes = { started_at: string | null; last_activity_at: string | null; submitted_at: string | null }

export const STUDY_STREAK_TABLES = ['study_days', 'study_day_pair_stats', 'exam_attempts'] as const

function examDays(rows: readonly AttemptTimes[]): string[] {
  return rows.flatMap((row) =>
    [row.started_at, row.last_activity_at, row.submitted_at].flatMap((stamp) => {
      if (stamp === null) return []
      const date = new Date(stamp)
      return Number.isNaN(date.getTime()) ? [] : [studyDayKey(date)]
    }),
  )
}

export async function readStudyStreak(database: SqlDatabase, today: Date): Promise<StudyStreak> {
  const [answered, attempts] = await Promise.all([database.getAll<{ day: string }>(selectAnsweredDays.sql), database.getAll<AttemptTimes>(selectExamAttemptTimes.sql)])
  return studyStreakOf([...answered.map((row) => row.day), ...examDays(attempts)], studyDayKey(today))
}

export interface StreakCalendarData {
  streak: StudyStreak
  activity: Map<string, DayActivity>
  firstStudyDay: string | null
}

export async function readStreakCalendar(database: SqlDatabase, today: Date): Promise<StreakCalendarData> {
  const [days, attempts] = await Promise.all([database.getAll<{ day: string; answers: number | null; study_ms: number | null }>(selectDayActivity.sql), database.getAll<AttemptTimes>(selectExamAttemptTimes.sql)])
  const activity = new Map<string, DayActivity>()
  for (const row of days) activity.set(row.day, { answers: Number(row.answers ?? 0), studyMs: Number(row.study_ms ?? 0), exam: false })
  for (const day of examDays(attempts)) activity.set(day, { ...(activity.get(day) ?? { answers: 0, studyMs: 0 }), exam: true })
  const studied = [...activity].filter(([, value]) => isStudyDay(value)).map(([day]) => day)
  return { streak: studyStreakOf(studied, studyDayKey(today)), activity, firstStudyDay: studied.length === 0 ? null : studied.sort()[0]! }
}
