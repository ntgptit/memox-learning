import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { LearningBoxMissingError, StudyGameMissingError, recordGamePassed } from './new-learning-progress'

const OWNER = '00000000-0000-4000-8000-00000000000a'
const CARD = '33333333-3333-4333-8333-333333333331'
const STEPS = ['review', 'match', 'guess', 'recall', 'fill'] as const

describe('recordGamePassed (local SQLite, client schema)', () => {
  let database: SqliteTestDatabase
  let ids: number
  const now = new Date('2026-11-10T12:00:00.000Z')

  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    ids = 0
    await database.execute(
      "INSERT INTO study_games (id, code, sort_order) VALUES ('1','review',1),('2','match',2),('3','guess',3),('4','recall',4),('5','fill',5)",
    )
    await database.execute(
      "INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, created_at) VALUES ('box-0', 0, 0, 0, '2026-01-01'), ('box-1', 1, 86400000, 12, '2026-01-01')",
    )
    await database.execute("INSERT INTO cards (id, deck_id) VALUES (?, 'deck')", [CARD])
    await database.execute(
      "INSERT INTO card_progress (id, box_id, attempt_count, success_count, is_excluded, last_answered_at) VALUES (?, 'box-0', 0, 0, 0, '2026-11-01T00:00:00.000Z')",
      [CARD],
    )
  })

  const pass = (step: (typeof STEPS)[number], enabledSteps: readonly (typeof STEPS)[number][] = STEPS) =>
    database.writeTransaction((transaction) =>
      recordGamePassed(transaction, { ownerId: OWNER, cardId: CARD, step, enabledSteps, now }, () => `g-${++ids}`),
    )
  const progress = () => database.getOptional('SELECT box_id, attempt_count, success_count, last_answered_at FROM card_progress')

  it('records each game once and promotes to Box 1 after the last one', async () => {
    for (const step of STEPS.slice(0, 4)) expect(await pass(step)).toEqual({ recorded: true, promoted: false })
    expect(await progress()).toMatchObject({ box_id: 'box-0', attempt_count: 0 })

    expect(await pass('fill')).toEqual({ recorded: true, promoted: true })
    expect(await progress()).toEqual({ box_id: 'box-1', attempt_count: 1, success_count: 1, last_answered_at: now.toISOString() })
    expect(await database.getAll('SELECT id FROM card_completed_games')).toHaveLength(5)
  })

  it('is idempotent: replaying a pass neither duplicates nor promotes twice', async () => {
    for (const step of STEPS) await pass(step)
    expect(await pass('fill')).toEqual({ recorded: false, promoted: false })
    expect(await pass('review')).toEqual({ recorded: false, promoted: false })
    expect(await progress()).toMatchObject({ box_id: 'box-1', attempt_count: 1, success_count: 1 })
    expect(await database.getAll('SELECT id FROM card_completed_games')).toHaveLength(5)
  })

  it('creates missing progress once after all games', async () => {
    await database.execute('DELETE FROM card_progress')
    for (const step of STEPS) await pass(step)
    expect(await progress()).toMatchObject({ box_id: 'box-1', attempt_count: 1, success_count: 1 })
    expect(await pass('fill')).toEqual({ recorded: false, promoted: false })
    expect(await database.getAll('SELECT id FROM card_progress')).toHaveLength(1)
  })

  it('counts only the enabled games', async () => {
    await pass('review', ['review', 'fill'])
    expect(await pass('fill', ['review', 'fill'])).toEqual({ recorded: true, promoted: true })
  })

  it('treats a card without a box as Box 0', async () => {
    await database.execute('UPDATE card_progress SET box_id = NULL')
    expect(await pass('review', ['review'])).toMatchObject({ promoted: true })
    expect(await progress()).toMatchObject({ box_id: 'box-1' })
  })

  it('fails (and writes nothing) when reference data or boxes are missing', async () => {
    await database.execute("DELETE FROM study_games WHERE code = 'fill'")
    await expect(pass('fill')).rejects.toBeInstanceOf(StudyGameMissingError)

    await database.execute("DELETE FROM srs_boxes WHERE position = 1")
    await expect(pass('review', ['review'])).rejects.toBeInstanceOf(LearningBoxMissingError)
    expect(await database.getAll('SELECT id FROM card_completed_games')).toEqual([])
    expect(await progress()).toMatchObject({ box_id: 'box-0' })
  })
})
