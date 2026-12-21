import { beforeEach, describe, expect, it } from 'vitest'

import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'
import { localSchemaSql } from '../../../../tests/local-schema'

import { readLatestDaySummary } from './latest-day-summary'

describe('readLatestDaySummary', () => {
  let database: SqliteTestDatabase
  beforeEach(() => {
    database = new SqliteTestDatabase(localSchemaSql())
  })

  it('is null before anything was studied', async () => {
    expect(await readLatestDaySummary(database)).toBeNull()
  })

  it('sums the newest day, not necessarily today, and counts learned, learning and repeated cards', async () => {
    const owner = '00000000-0000-4000-8000-00000000000a'
    await database.execute("INSERT INTO study_days (id, owner_id, device_id, day, total_ms) VALUES ('old', ?, 'd1', '2026-11-01', 100000), ('a', ?, 'd1', '2026-11-05', 60000), ('b', ?, 'd2', '2026-11-05', 30000)", [owner, owner, owner])
    await database.execute("INSERT INTO study_day_pair_stats (id, owner_id, study_day_id, lower_language_id, higher_language_id) VALUES ('p', ?, 'a', 1, 2)", [owner])
    await database.execute(
      "INSERT INTO study_day_cards (id, owner_id, pair_stat_id, card_id, status) VALUES ('c1', ?, 'p', 'x', 'learned'), ('c2', ?, 'p', 'y', 'learning'), ('c3', ?, 'p', 'x', 'repeated'), ('c4', ?, 'p', 'z', 'added')",
      [owner, owner, owner, owner],
    )
    expect(await readLatestDaySummary(database)).toEqual({ day: '2026-11-05', totalMs: 90000, touchedCardCount: 3 })
  })
})
