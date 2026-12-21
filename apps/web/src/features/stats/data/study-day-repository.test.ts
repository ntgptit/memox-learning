import { beforeEach, describe, expect, it } from 'vitest'

import { studyDayKey } from '@/shared/lib/dates'
import type { SqlExecutor } from '@/shared/lib/sql-database'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { StudyDayRepository } from './study-day-repository'

const OWNER = '00000000-0000-4000-8000-00000000000a'

describe('StudyDayRepository (local SQLite, client schema)', () => {
  let database: SqliteTestDatabase
  let repository: StudyDayRepository
  let ids: number
  const now = new Date(2026, 10, 10, 9, 30)
  const context = { ownerId: OWNER, deviceId: 'phone', now, firstLanguageId: 2, secondLanguageId: 1 }
  const write = (run: (transaction: SqlExecutor) => Promise<void>) => database.writeTransaction((transaction) => run(transaction))

  beforeEach(() => {
    database = new SqliteTestDatabase(localSchemaSql())
    ids = 0
    repository = new StudyDayRepository(() => `id-${++ids}`)
  })

  const pairs = () =>
    database.getAll(
      'SELECT d.day, d.device_id, p.lower_language_id AS lower, p.higher_language_id AS higher, p.right_count, p.wrong_count, p.right_repeat_count, p.wrong_repeat_count, p.learning_ms, p.repeating_ms FROM study_day_pair_stats p JOIN study_days d ON d.id = p.study_day_id ORDER BY d.device_id',
    )

  it('creates the (local day, device) row and the ordered language pair, then adds to them', async () => {
    await write((tx) => repository.recordAnswer(tx, context, { cardId: 'c1', kind: 'learn', correct: true, status: 'learning' }))
    await write((tx) => repository.recordAnswer(tx, context, { cardId: 'c1', kind: 'learn', correct: false, status: 'learning' }))
    await write((tx) => repository.recordAnswer(tx, context, { cardId: 'c2', kind: 'repeat', correct: true, status: 'repeated' }))
    await write((tx) => repository.recordAnswer(tx, context, { cardId: 'c3', kind: 'repeat', correct: false, status: 'learning' }))
    await write((tx) => repository.addStudyTime(tx, context, 'learn', 1500.4))
    await write((tx) => repository.addStudyTime(tx, context, 'repeat', 2000))
    expect(await pairs()).toEqual([
      { day: studyDayKey(now), device_id: 'phone', lower: 1, higher: 2, right_count: 1, wrong_count: 1, right_repeat_count: 1, wrong_repeat_count: 1, learning_ms: 1500, repeating_ms: 2000 },
    ])
  })

  it('stores a pair given in either order under (lower, higher) and adds both orientations to one row (BR-USTAT-005)', async () => {
    const reversed = { ...context, firstLanguageId: 1, secondLanguageId: 2 }
    await write((tx) => repository.recordAnswer(tx, context, { cardId: 'c1', kind: 'learn', correct: true, status: 'learning' }))
    await write((tx) => repository.recordAnswer(tx, reversed, { cardId: 'c2', kind: 'learn', correct: true, status: 'learning' }))
    expect(await pairs()).toEqual([
      { day: studyDayKey(now), device_id: 'phone', lower: 1, higher: 2, right_count: 2, wrong_count: 0, right_repeat_count: 0, wrong_repeat_count: 0, learning_ms: 0, repeating_ms: 0 },
    ])
  })

  it('marks a card with a status without touching any counter (Review passing a card, BR-USTAT-013)', async () => {
    await write((tx) => repository.markCardStatus(tx, context, 'c1', 'learning'))
    await write((tx) => repository.markCardStatus(tx, context, 'c1', 'learning'))
    expect(await database.getAll('SELECT card_id, status FROM study_day_cards')).toEqual([{ card_id: 'c1', status: 'learning' }])
    expect(await pairs()).toEqual([
      { day: studyDayKey(now), device_id: 'phone', lower: 1, higher: 2, right_count: 0, wrong_count: 0, right_repeat_count: 0, wrong_repeat_count: 0, learning_ms: 0, repeating_ms: 0 },
    ])
  })

  it('counts each card once per status and day', async () => {
    for (let index = 0; index < 3; index += 1) {
      await write((tx) => repository.recordAnswer(tx, context, { cardId: 'c1', kind: 'learn', correct: true, status: 'learning' }))
    }
    await write((tx) => repository.recordAnswer(tx, context, { cardId: 'c1', kind: 'repeat', correct: true, status: 'learned' }))
    await write((tx) => repository.recordCardAdded(tx, context, 'c1'))
    expect(await database.getAll('SELECT card_id, status FROM study_day_cards ORDER BY status')).toEqual([
      { card_id: 'c1', status: 'added' },
      { card_id: 'c1', status: 'learned' },
      { card_id: 'c1', status: 'learning' },
    ])
  })

  it('keeps devices and days apart', async () => {
    await write((tx) => repository.recordAnswer(tx, context, { cardId: 'c1', kind: 'learn', correct: true, status: 'learning' }))
    await write((tx) => repository.recordAnswer(tx, { ...context, deviceId: 'laptop' }, { cardId: 'c1', kind: 'learn', correct: true, status: 'learning' }))
    const tomorrow = new Date(2026, 10, 11, 0, 5)
    await write((tx) => repository.recordAnswer(tx, { ...context, now: tomorrow }, { cardId: 'c1', kind: 'learn', correct: true, status: 'learning' }))
    expect(await database.getAll('SELECT day, device_id FROM study_days ORDER BY day, device_id')).toEqual([
      { day: '2026-11-10', device_id: 'laptop' },
      { day: '2026-11-10', device_id: 'phone' },
      { day: '2026-11-11', device_id: 'phone' },
    ])
  })

  it('adds visible app time to the day and ignores non-positive durations', async () => {
    await write((tx) => repository.addAppTime(tx, context, 60_000))
    await write((tx) => repository.addAppTime(tx, context, -5))
    await write((tx) => repository.addStudyTime(tx, context, 'learn', Number.NaN))
    expect(await database.getAll('SELECT total_ms FROM study_days')).toEqual([{ total_ms: 60_000 }])
    expect(await database.getAll('SELECT id FROM study_day_pair_stats')).toEqual([])
  })
})
