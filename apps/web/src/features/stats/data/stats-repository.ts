import type { SqlDatabase } from '@/shared/lib/sql-database'

import { languagePair } from '../domain/day-card-status'
import { buildDailySeries, type DayPoint, type DayTotals } from '../domain/daily-series'
import { selectDayCardStatusesInRange, selectDayCountersInRange, selectDayTotals, selectStatisticsLanguagePairs } from './statements'

export class StatsRepository {
  private readonly database: SqlDatabase

  constructor(database: SqlDatabase) {
    this.database = database
  }

  async languagePairs(): Promise<{ lower: number; higher: number }[]> {
    const rows = await this.database.getAll<{ lower: number; higher: number }>(
      selectStatisticsLanguagePairs.sql,
    )
    return rows.map((row) => ({ lower: Number(row.lower), higher: Number(row.higher) }))
  }

  async daily(from: string, to: string, pair?: { firstLanguageId: number; secondLanguageId: number }): Promise<DayPoint[]> {
    const filter = pair === undefined ? null : languagePair(pair.firstLanguageId, pair.secondLanguageId)
    const range = [from, to, filter?.lower ?? null, filter?.higher ?? null]

    const counters = await this.database.getAll<{ day: string } & Record<string, number>>(
      selectDayCountersInRange.sql,
      range,
    )
    const appTime = await this.database.getAll<{ day: string; totalMs: number }>(
      selectDayTotals.sql,
      [from, to],
    )
    const cards = await this.database.getAll<{ day: string; status: string; count: number }>(
      selectDayCardStatusesInRange.sql,
      range,
    )

    const totals = new Map<string, Partial<DayTotals>>()
    const entry = (day: string) => {
      const existing = totals.get(day) ?? {}
      totals.set(day, existing)
      return existing
    }
    for (const row of counters) {
      Object.assign(entry(row.day), {
        rightCount: Number(row.rightCount),
        wrongCount: Number(row.wrongCount),
        rightRepeatCount: Number(row.rightRepeatCount),
        wrongRepeatCount: Number(row.wrongRepeatCount),
        learningMs: Number(row.learningMs),
        repeatingMs: Number(row.repeatingMs),
      })
    }
    for (const row of appTime) entry(row.day).totalMs = Number(row.totalMs)
    const statusKey = { learning: 'learningCards', learned: 'learnedCards', repeated: 'repeatedCards', added: 'addedCards' } as const
    for (const row of cards) {
      const key = statusKey[row.status as keyof typeof statusKey]
      if (key !== undefined) entry(row.day)[key] = Number(row.count)
    }
    return buildDailySeries(from, to, totals)
  }
}
