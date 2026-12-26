// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { LiveSqliteTestDatabase } from '../../../../tests/live-sqlite-database'
import { localSchemaSql } from '../../../../tests/local-schema'
import { useRoundStreak } from './use-round-streak'

const at = (stamp: string) => vi.setSystemTime(new Date(stamp))

async function answerOn(database: LiveSqliteTestDatabase, day: string) {
  await act(async () => {
    await database.execute('INSERT INTO study_days (id, owner_id, day) VALUES (?, ?, ?)', [day, 'owner-1', day])
    await database.execute('INSERT INTO study_day_pair_stats (id, owner_id, study_day_id, right_count) VALUES (?, ?, ?, 1)', [`stats-${day}`, 'owner-1', day])
  })
}

function play(database: LiveSqliteTestDatabase | null, inRound = false) {
  return renderHook((props: { inRound: boolean }) => useRoundStreak(database, props.inRound), { initialProps: { inRound } })
}

describe('useRoundStreak', () => {
  let database: LiveSqliteTestDatabase
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    at('2026-12-10T09:00:00')
    database = new LiveSqliteTestDatabase(localSchemaSql())
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('gives the week when the round makes today a study day', async () => {
    await answerOn(database, '2026-12-09')
    const { result, rerender } = play(database)
    await waitFor(() => expect(result.current).toEqual({ days: 1, week: null }))
    rerender({ inRound: true })
    await answerOn(database, '2026-12-10')
    await waitFor(() => expect(result.current.days).toBe(2))
    expect(result.current.week?.map((day) => day.studied)).toEqual([false, false, true, true, false, false, false])
  })

  it('gives no week when today already counted, a mock exam included', async () => {
    await database.execute("INSERT INTO exam_attempts (id, user_id, version_id, mode, status, started_at) VALUES ('attempt-1', 'owner-1', 'v', 'mock', 'in_progress', ?)", [new Date('2026-12-10T08:00:00').toISOString()])
    const { result, rerender } = play(database)
    await waitFor(() => expect(result.current.days).toBe(1))
    rerender({ inRound: true })
    await answerOn(database, '2026-12-09')
    await waitFor(() => expect(result.current.days).toBe(2))
    expect(result.current.week).toBeNull()
  })

  it('gives the week once: the next round of the same screen starts from a studied day', async () => {
    const { result, rerender } = play(database)
    await waitFor(() => expect(result.current.days).toBe(0))
    rerender({ inRound: true })
    await answerOn(database, '2026-12-10')
    await waitFor(() => expect(result.current.week).not.toBeNull())
    rerender({ inRound: false })
    rerender({ inRound: true })
    expect(result.current).toEqual({ days: 1, week: null })
  })

  it('counts the new day of a round that runs past midnight', async () => {
    at('2026-12-10T23:58:00')
    await answerOn(database, '2026-12-10')
    const { result, rerender } = play(database)
    await waitFor(() => expect(result.current.days).toBe(1))
    rerender({ inRound: true })
    at('2026-12-11T00:03:00')
    await answerOn(database, '2026-12-11')
    await waitFor(() => expect(result.current.days).toBe(2))
    expect(result.current.week?.find((day) => day.today)?.day).toBe('2026-12-11')
  })

  it('has nothing to say before the database is ready', () => {
    expect(play(null, true).result.current).toEqual({ days: null, week: null })
  })
})
