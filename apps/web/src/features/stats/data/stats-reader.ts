
import { selectLanguages, type LanguageRow } from '@/features/languages'
import { studyDayKey } from '@/shared/lib/dates'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import type { DayPoint } from '../domain/daily-series'
import { examSummary, type ExamSummary } from '../domain/exam-summary'
import { masteryCounts, type MasteryCounts } from '../domain/mastery-counts'
import { periodRange, type StatsPeriod } from '../domain/stats-period'
import { monthOf, studyDaysIn } from '../domain/streak-calendar'
import { selectCardCountsByProgress, selectExamScoreHistory } from './statements'
import { StatsRepository } from './stats-repository'
import { readStreakCalendar } from './study-streak'

export interface StatsData {
  series: DayPoint[]
  previous: DayPoint[]
  pairs: { lower: number; higher: number; label: string }[]
  mastery: MasteryCounts
  streak: { current: number; longest: number; daysInMonth: number }
  exams: ExamSummary
}

export const STATS_TABLES = ['study_days', 'study_day_pair_stats', 'study_day_cards', 'languages', 'exam_attempts', 'exam_results', 'srs_boxes', 'card_progress', 'cards'] as const

export async function readStats(database: SqlDatabase, options: { period: StatsPeriod; pair: { lower: number; higher: number } | null; today: Date }): Promise<StatsData> {
  const range = periodRange(options.period, options.today)
  const repository = new StatsRepository(database)
  const [days, pairs, languages, calendar, progress, results] = await Promise.all([
    repository.daily(range.previousFrom, range.to, options.pair === null ? undefined : { firstLanguageId: options.pair.lower, secondLanguageId: options.pair.higher }),
    repository.languagePairs(),
    database.getAll<LanguageRow>(selectLanguages.sql),
    readStreakCalendar(database, options.today),
    database.getAll<{ percent: number; cards: number }>(selectCardCountsByProgress.sql),
    database.getAll<{ graded_at: string; total_score: number; max_score: number }>(selectExamScoreHistory.sql, [-1]),
  ])
  const name = (id: number) => languages.find((language) => Number(language.id) === id)?.name ?? '?'
  return {
    series: days.filter((point) => point.day >= range.from),
    previous: days.filter((point) => point.day <= range.previousTo),
    pairs: pairs.map((pair) => ({ ...pair, label: `${name(pair.lower)} – ${name(pair.higher)}` })),
    mastery: masteryCounts(progress.map((row) => ({ percent: Number(row.percent), cards: Number(row.cards) }))),
    streak: { current: calendar.streak.current, longest: calendar.streak.longest, daysInMonth: studyDaysIn(monthOf(studyDayKey(options.today)), calendar.activity) },
    exams: examSummary(
      results.map((row) => ({ gradedAt: row.graded_at, score: Number(row.total_score), max: Number(row.max_score) })),
      range,
    ),
  }
}
