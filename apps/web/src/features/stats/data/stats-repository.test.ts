import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { StatsRepository } from './stats-repository'
import { StudyDayRepository } from './study-day-repository'

const OWNER = '00000000-0000-4000-8000-00000000000a'

describe('StatsRepository (local SQLite, client schema)', () => {
  let database: SqliteTestDatabase
  let stats: StatsRepository
  let writer: StudyDayRepository
  let ids: number
  const day1 = new Date(2026, 10, 10, 9)
  const day3 = new Date(2026, 10, 12, 21)
  const enVi = { firstLanguageId: 1, secondLanguageId: 2 }
  const jaVi = { firstLanguageId: 3, secondLanguageId: 2 }

  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    stats = new StatsRepository(database)
    ids = 0
    writer = new StudyDayRepository(() => `id-${++ids}`)
    const write = async (deviceId: string, now: Date, pair: typeof enVi, cardId: string, correct: boolean, status: 'learning' | 'learned') =>
      database.writeTransaction((tx) => writer.recordAnswer(tx, { ownerId: OWNER, deviceId, now, ...pair }, { cardId, kind: 'learn', correct, status }))
    await write('phone', day1, enVi, 'c1', true, 'learning')
    await write('laptop', day1, enVi, 'c1', false, 'learning')
    await write('laptop', day1, jaVi, 'c2', true, 'learned')
    await write('phone', day3, enVi, 'c3', true, 'learning')
    await database.writeTransaction((tx) => writer.addAppTime(tx, { ownerId: OWNER, deviceId: 'phone', now: day1 }, 30_000))
    await database.writeTransaction((tx) => writer.addAppTime(tx, { ownerId: OWNER, deviceId: 'laptop', now: day1 }, 45_000))
  })

  it('sums devices per day on a continuous axis', async () => {
    const series = await stats.daily('2026-11-10', '2026-11-12')
    expect(series.map((point) => [point.day, point.rightCount, point.wrongCount])).toEqual([
      ['2026-11-10', 2, 1],
      ['2026-11-11', 0, 0],
      ['2026-11-12', 1, 0],
    ])
    expect(series[0]).toMatchObject({ totalMs: 75_000, learningCards: 1, learnedCards: 1, quality: 2 / 3 })
  })

  it('filters by language pair in either order', async () => {
    const series = await stats.daily('2026-11-10', '2026-11-10', { firstLanguageId: 2, secondLanguageId: 1 })
    expect(series[0]).toMatchObject({ rightCount: 1, wrongCount: 1, learningCards: 1, learnedCards: 0 })
    expect(await stats.languagePairs()).toEqual([
      { lower: 1, higher: 2 },
      { lower: 2, higher: 3 },
    ])
  })
})
