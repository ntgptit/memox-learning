import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { readPreferences, savePreference } from '@/features/preferences'

import { LiveSqliteTestDatabase } from '../../../../tests/live-sqlite-database'
import { localSchemaSql } from '../../../../tests/local-schema'

import { useGameHints } from './use-game-hints'

const OWNER = '00000000-0000-4000-8000-00000000000a'

describe('useGameHints (Q-AU4)', () => {
  let database: LiveSqliteTestDatabase
  beforeEach(() => {
    window.localStorage.clear()
    database = new LiveSqliteTestDatabase(localSchemaSql())
  })

  it('shows the Recall hint once per account, and only while Recall is on screen', async () => {
    const { result, rerender } = renderHook(({ game }) => useGameHints(database, OWNER, game), { initialProps: { game: 'guess' } })
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(result.current.recall.shown).toBe(false)
    rerender({ game: 'recall' })
    await waitFor(() => expect(result.current.recall.shown).toBe(true))
    expect((await readPreferences(database))['game.recall_hint_seen']).toBe(true)
    result.current.recall.dismiss()
    await waitFor(() => expect(result.current.recall.shown).toBe(false))
  })

  it('does not show it to an account that has seen it', async () => {
    await savePreference(database, OWNER, 'game.recall_hint_seen', true)
    const { result } = renderHook(() => useGameHints(database, OWNER, 'recall'))
    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(result.current.recall.shown).toBe(false)
  })

  it('asks for the "Right answer" explanation until its box was ticked once (BR-TYPE-015)', async () => {
    const { result } = renderHook(() => useGameHints(database, OWNER, 'fill'))
    await waitFor(() => expect(result.current.fillRight.needed).toBe(true))
    result.current.fillRight.neverShow()
    await waitFor(() => expect(result.current.fillRight.needed).toBe(false))
    await waitFor(async () => expect((await readPreferences(database))['game.fill_right_hint_seen']).toBe(true))
  })
})
