import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { StudyDayRepository } from './study-day-repository'
import { readCardsStudiedOnDay } from './today-cards'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const enVi = { firstLanguageId: 1, secondLanguageId: 2 }
const jaVi = { firstLanguageId: 3, secondLanguageId: 2 }

describe('the different cards studied on a day', () => {
  let database: SqliteTestDatabase
  let writer: StudyDayRepository
  let ids: number
  const day = new Date(2026, 10, 22, 12)

  const answer = (now: Date, pair: typeof enVi, cardId: string, status: 'learning' | 'learned' | 'repeated', device = 'phone') =>
    database.writeTransaction((tx) => writer.recordAnswer(tx, { ownerId: OWNER, deviceId: device, now, ...pair }, { cardId, kind: status === 'repeated' ? 'repeat' : 'learn', correct: true, status }))

  beforeEach(() => {
    database = new SqliteTestDatabase(localSchemaSql())
    ids = 0
    writer = new StudyDayRepository(() => `id-${++ids}`)
  })

  it('is zero before any study', async () => {
    expect(await readCardsStudiedOnDay(database, '2026-11-22')).toBe(0)
  })

  it('counts a card once however many answers, statuses and devices it has', async () => {
    await answer(new Date(2026, 10, 22, 9), enVi, 'c1', 'learning')
    await answer(new Date(2026, 10, 22, 9, 5), enVi, 'c1', 'learned')
    await answer(new Date(2026, 10, 22, 9, 6), enVi, 'c1', 'repeated', 'laptop')
    await answer(new Date(2026, 10, 22, 10), jaVi, 'c2', 'repeated')
    expect(await readCardsStudiedOnDay(database, '2026-11-22')).toBe(2)
  })

  it('leaves out other days', async () => {
    await answer(new Date(2026, 10, 21, 9), enVi, 'c1', 'repeated')
    await answer(day, enVi, 'c2', 'repeated')
    expect(await readCardsStudiedOnDay(database, '2026-11-22')).toBe(1)
  })
})
