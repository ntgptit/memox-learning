import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { StudyDayRepository } from './study-day-repository'
import { readHomeWeekProgress, readWeekLearned } from './week-learned'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const enVi = { firstLanguageId: 1, secondLanguageId: 2 }
const jaVi = { firstLanguageId: 3, secondLanguageId: 2 }

describe('the cards learned in the last seven days', () => {
  let database: SqliteTestDatabase
  let writer: StudyDayRepository
  let ids: number
  const today = new Date(2026, 10, 22, 12)

  const learn = (now: Date, pair: typeof enVi, cardId: string, status: 'learning' | 'learned') =>
    database.writeTransaction((tx) => writer.recordAnswer(tx, { ownerId: OWNER, deviceId: 'phone', now, ...pair }, { cardId, kind: 'learn', correct: true, status }))

  beforeEach(() => {
    database = new SqliteTestDatabase(localSchemaSql())
    ids = 0
    writer = new StudyDayRepository(() => `id-${++ids}`)
  })

  it('is zero before any study', async () => {
    expect(await readWeekLearned(database, today)).toBe(0)
  })

  it('counts the cards that became learned in every pair, not those still learning', async () => {
    await learn(new Date(2026, 10, 22, 9), enVi, 'c1', 'learned')
    await learn(new Date(2026, 10, 21, 9), jaVi, 'c2', 'learned')
    await learn(new Date(2026, 10, 21, 10), enVi, 'c3', 'learning')
    expect(await readWeekLearned(database, today)).toBe(2)
  })

  it('leaves out a day older than the seven ending today', async () => {
    await learn(new Date(2026, 10, 16, 9), enVi, 'c1', 'learned')
    await learn(new Date(2026, 10, 15, 9), enVi, 'c2', 'learned')
    expect(await readWeekLearned(database, today)).toBe(1)
  })

  it('returns the 7 daily learned counts ending today alongside their total', async () => {
    await learn(new Date(2026, 10, 16, 9), enVi, 'c1', 'learned')
    await learn(new Date(2026, 10, 21, 9), jaVi, 'c2', 'learned')
    await learn(new Date(2026, 10, 22, 9), enVi, 'c3', 'learned')
    await learn(new Date(2026, 10, 22, 10), enVi, 'c4', 'learned')
    const progress = await readHomeWeekProgress(database, today)
    expect(progress.total).toBe(4)
    expect(progress.days).toHaveLength(7)
    expect(progress.days).toEqual([
      { day: '2026-11-16', learnedCards: 1 },
      { day: '2026-11-17', learnedCards: 0 },
      { day: '2026-11-18', learnedCards: 0 },
      { day: '2026-11-19', learnedCards: 0 },
      { day: '2026-11-20', learnedCards: 0 },
      { day: '2026-11-21', learnedCards: 1 },
      { day: '2026-11-22', learnedCards: 2 },
    ])
  })
})
