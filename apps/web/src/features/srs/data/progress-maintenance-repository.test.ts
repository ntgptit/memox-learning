import { beforeEach, describe, expect, it } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { NewBoxMissingError, ProgressMaintenanceRepository } from './progress-maintenance-repository'

describe('ProgressMaintenanceRepository (local SQLite, client schema)', () => {
  let database: SqliteTestDatabase
  let repository: ProgressMaintenanceRepository
  const now = new Date('2026-11-10T12:00:00.000Z')
  const OLD = '2026-10-01T00:00:00.000Z'

  beforeEach(async () => {
    database = new SqliteTestDatabase(localSchemaSql())
    repository = new ProgressMaintenanceRepository(database, () => now)
    await database.execute("INSERT INTO srs_boxes (id, position, created_at) VALUES ('box-0', 0, '2026-01-01'), ('box-5', 5, '2026-01-01')")
    for (const [cardId, deckId] of [['a', 'root'], ['b', 'child'], ['c', 'other']]) {
      await database.execute('INSERT INTO cards (id, deck_id) VALUES (?, ?)', [cardId, deckId])
      await database.execute("INSERT INTO card_progress (id, box_id, attempt_count, success_count, is_excluded, last_answered_at) VALUES (?, 'box-5', 8, 6, 0, ?)", [cardId, OLD])
      await database.execute('INSERT INTO card_completed_games (id, card_id, game_id) VALUES (?, ?, 1)', [`g-${cardId}`, cardId])
      await database.execute("INSERT INTO card_check_marks (id, card_id, source) VALUES (?, ?, 'repeat')", [`m-${cardId}`, cardId])
    }
  })

  const progress = (cardId: string) =>
    database.getOptional('SELECT box_id, attempt_count, success_count, is_excluded, last_answered_at FROM card_progress WHERE id = ?', [cardId])
  const count = async (table: string, cardId: string) =>
    (await database.getAll(`SELECT id FROM ${table} WHERE card_id = ?`, [cardId])).length

  it('reset statistics clears box, counters, game progress and marks of the given decks only', async () => {
    expect(await repository.resetStatistics(['root', 'child'])).toBe(2)
    for (const cardId of ['a', 'b']) {
      expect(await progress(cardId)).toEqual({ box_id: 'box-0', attempt_count: 0, success_count: 0, is_excluded: 0, last_answered_at: now.toISOString() })
      expect(await count('card_completed_games', cardId)).toBe(0)
      expect(await count('card_check_marks', cardId)).toBe(0)
    }
    expect(await progress('c')).toMatchObject({ box_id: 'box-5', attempt_count: 8 })
    expect(await repository.resetStatistics([])).toBe(0)
  })

  it('learn again keeps counters and marks', async () => {
    await repository.relearn(['a'])
    expect(await progress('a')).toEqual({ box_id: 'box-0', attempt_count: 8, success_count: 6, is_excluded: 0, last_answered_at: now.toISOString() })
    expect(await count('card_completed_games', 'a')).toBe(0)
    expect(await count('card_check_marks', 'a')).toBe(1)
  })

  it('learn again for decks: only cards past Box 0 go back, the rest stay as they are', async () => {
    await database.execute("UPDATE card_progress SET box_id = 'box-0' WHERE id = 'b'")

    expect(await repository.startedCardCount(['root', 'child'])).toBe(1)
    expect(await repository.startedCardCount([])).toBe(0)

    expect(await repository.relearnDeck(['root', 'child'])).toBe(1)
    expect(await progress('a')).toEqual({ box_id: 'box-0', attempt_count: 8, success_count: 6, is_excluded: 0, last_answered_at: now.toISOString() })
    expect(await count('card_completed_games', 'a')).toBe(0)
    expect(await count('card_check_marks', 'a')).toBe(1)
    expect(await progress('b')).toMatchObject({ box_id: 'box-0', last_answered_at: OLD })
    expect(await count('card_completed_games', 'b')).toBe(1)
    expect(await progress('c')).toMatchObject({ box_id: 'box-5' })
    expect(await repository.startedCardCount(['root', 'child'])).toBe(0)
    expect(await repository.relearnDeck(['root', 'child'])).toBe(0)
  })

  it('counts an excluded card as learned and keeps it excluded', async () => {
    await repository.setExcluded(['a'], true)
    expect(await repository.startedCardCount(['root'])).toBe(1)
    await repository.relearnDeck(['root'])
    expect(await progress('a')).toMatchObject({ box_id: 'box-0', is_excluded: 1 })
  })

  it('excluding changes only the flag', async () => {
    await repository.setExcluded(['a', 'b'], true)
    expect(await progress('a')).toEqual({ box_id: 'box-5', attempt_count: 8, success_count: 6, is_excluded: 1, last_answered_at: OLD })
    expect(await count('card_completed_games', 'a')).toBe(1)
    await repository.setExcluded(['a'], false)
    expect(await progress('a')).toMatchObject({ is_excluded: 0 })
  })

  it('reads which of the given cards are excluded, and nothing for none or for unknown ids', async () => {
    expect(await repository.excludedIds(['a', 'b'])).toEqual(new Set())
    await repository.setExcluded(['a'], true)
    expect(await repository.excludedIds(['a', 'b', 'no-such-card'])).toEqual(new Set(['a']))
    expect(await repository.excludedIds(['b'])).toEqual(new Set())
    expect(await repository.excludedIds([])).toEqual(new Set())
    await repository.setExcluded(['a'], false)
    expect(await repository.excludedIds(['a'])).toEqual(new Set())
  })

  it('needs Box 0 for the resets and writes nothing without it', async () => {
    await database.execute("DELETE FROM srs_boxes WHERE position = 0")
    await expect(repository.relearn(['a'])).rejects.toBeInstanceOf(NewBoxMissingError)
    await expect(repository.relearnDeck(['root'])).rejects.toBeInstanceOf(NewBoxMissingError)
    expect(await count('card_completed_games', 'a')).toBe(1)
  })
})
