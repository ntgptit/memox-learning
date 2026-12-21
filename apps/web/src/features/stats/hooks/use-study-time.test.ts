// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { useAppTime, useStudyTime } from './use-study-time'

const OWNER = '00000000-0000-4000-8000-00000000000a'

describe('useStudyTime / useAppTime (local SQLite)', () => {
  let database: SqliteTestDatabase

  beforeEach(() => {
    database = new SqliteTestDatabase(localSchemaSql())
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 10, 5, 9, 0))
  })
  afterEach(() => vi.useRealTimers())

  const settle = () => vi.waitFor(async () => expect((await database.getAll('SELECT id FROM study_days')).length).toBeGreaterThan(0))

  it('adds the time a learn or review screen is shown to its language pair', async () => {
    const target = { database, ownerId: OWNER, firstLanguageId: 2, secondLanguageId: 1 }
    const learn = renderHook(() => useStudyTime('learn', target))
    vi.setSystemTime(new Date(2026, 10, 5, 9, 3))
    learn.unmount()
    await settle()
    vi.setSystemTime(new Date(2026, 10, 5, 9, 3))
    const review = renderHook(() => useStudyTime('repeat', target))
    vi.setSystemTime(new Date(2026, 10, 5, 9, 4))
    review.unmount()

    await vi.waitFor(async () =>
      expect(await database.getAll('SELECT lower_language_id, higher_language_id, learning_ms, repeating_ms FROM study_day_pair_stats')).toEqual([
        { lower_language_id: 1, higher_language_id: 2, learning_ms: 180_000, repeating_ms: 60_000 },
      ]),
    )
  })

  it('counts nothing until the screen has something to study', async () => {
    const { unmount } = renderHook(() => useStudyTime('learn', null))
    vi.setSystemTime(new Date(2026, 10, 5, 9, 3))
    unmount()
    await Promise.resolve()
    expect(await database.getAll('SELECT id FROM study_day_pair_stats')).toEqual([])
  })

  it('adds the time the app is shown to the day of this device', async () => {
    const { unmount } = renderHook(() => useAppTime(database, OWNER))
    vi.setSystemTime(new Date(2026, 10, 5, 9, 10))
    unmount()
    await vi.waitFor(async () => expect(await database.getAll('SELECT day, total_ms FROM study_days')).toEqual([{ day: '2026-11-05', total_ms: 600_000 }]))
  })
})
