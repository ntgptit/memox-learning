import { beforeEach, describe, expect, it } from 'vitest'

import { MS_PER_DAY } from '@/shared/lib/dates'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { InvalidIntervalsError, SrsSettingsRepository } from './srs-settings-repository'

const DAYS: Record<number, number> = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 7, 5: 14, 6: 30, 7: 90, 100: 0 }

describe('SrsSettingsRepository (local SQLite, client schema)', () => {
  let database: SqliteTestDatabase
  let repository: SrsSettingsRepository
  const now = new Date('2026-11-10T12:00:00.000Z')

  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    repository = new SrsSettingsRepository(database, () => now)
    for (const [position, days] of Object.entries(DAYS)) {
      await database.execute(
        "INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, wrong_answer_action, updated_at) VALUES (?, ?, ?, 0, 'move_to_first_box', 'old')",
        [`box-${position}`, Number(position), days * MS_PER_DAY],
      )
    }
  })

  it('loads the Box 1..7 schedule and the shared action', async () => {
    const settings = await repository.load()
    expect(settings?.intervals[4]).toBe(7 * MS_PER_DAY)
    expect(settings?.wrongAnswerAction).toBe('move_to_first_box')
  })

  it('returns null until all boxes are synced, and null action when boxes disagree', async () => {
    await database.execute("UPDATE srs_boxes SET wrong_answer_action = 'nothing' WHERE position = 3")
    expect((await repository.load())?.wrongAnswerAction).toBeNull()
    await database.execute('DELETE FROM srs_boxes WHERE position = 5')
    expect(await repository.load()).toBeNull()
  })

  it('saves valid intervals and only touches changed boxes', async () => {
    const settings = await repository.load()
    await repository.saveIntervals({ ...settings!.intervals, 7: 120 * MS_PER_DAY })
    const rows = await database.getAll<{ position: number; review_interval_ms: number; updated_at: string }>(
      'SELECT position, review_interval_ms, updated_at FROM srs_boxes WHERE updated_at <> ? ORDER BY position',
      ['old'],
    )
    expect(rows).toEqual([{ position: 7, review_interval_ms: 120 * MS_PER_DAY, updated_at: now.toISOString() }])
  })

  it('rejects an invalid schedule without writing', async () => {
    const settings = await repository.load()
    await expect(repository.saveIntervals({ ...settings!.intervals, 2: MS_PER_DAY })).rejects.toBeInstanceOf(InvalidIntervalsError)
    expect((await repository.load())?.intervals[2]).toBe(2 * MS_PER_DAY)
  })

  it('writes one wrong-answer action to all nine boxes', async () => {
    await repository.saveWrongAnswerAction('move_to_previous_box')
    expect(await database.getAll('SELECT DISTINCT wrong_answer_action FROM srs_boxes')).toEqual([{ wrong_answer_action: 'move_to_previous_box' }])
    expect((await repository.load())?.wrongAnswerAction).toBe('move_to_previous_box')
  })

  it('returns null, not an error, when no box has synced yet', async () => {
    await database.execute('DELETE FROM srs_boxes')
    expect(await repository.load()).toBeNull()
  })

  it('changes no interval when the write fails halfway', async () => {
    const settings = await repository.load()
    await database.execute("CREATE TRIGGER fail_box_5 BEFORE UPDATE ON srs_boxes WHEN NEW.position = 5 BEGIN SELECT RAISE(ABORT, 'boom'); END")
    await expect(
      repository.saveIntervals({ ...settings!.intervals, 3: 4 * MS_PER_DAY, 5: 20 * MS_PER_DAY, 7: 120 * MS_PER_DAY }),
    ).rejects.toThrow('boom')
    await database.execute('DROP TRIGGER fail_box_5')
    expect((await repository.load())?.intervals).toEqual(settings!.intervals)
  })

  it('changes the wrong-answer action of all nine boxes or none', async () => {
    await database.execute("CREATE TRIGGER fail_box_100 BEFORE UPDATE ON srs_boxes WHEN NEW.position = 100 BEGIN SELECT RAISE(ABORT, 'boom'); END")
    await expect(repository.saveWrongAnswerAction('reset_to_new')).rejects.toThrow('boom')
    expect(await database.getAll('SELECT DISTINCT wrong_answer_action FROM srs_boxes')).toEqual([{ wrong_answer_action: 'move_to_first_box' }])
  })
})
