// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { SqlDatabase } from '@/shared/lib/sql-database'

const readPreferences = vi.fn()
const savePreference = vi.fn()
vi.mock('@/features/preferences', () => ({ readPreferences: (...args: unknown[]) => readPreferences(...args), savePreference: (...args: unknown[]) => savePreference(...args) }))

import { useFirstRunHint } from './use-first-run-hint'

const database = {} as SqlDatabase
const account = { database, ownerId: 'owner-1' }
const options = { preference: 'game.review.swipe_hint_seen', storageKey: 'test-hint', account } as const

beforeEach(() => {
  window.localStorage.clear()
  readPreferences.mockReset().mockResolvedValue({ 'game.review.swipe_hint_seen': false })
  savePreference.mockReset().mockResolvedValue(undefined)
})

describe('useFirstRunHint (AC-D1..D4)', () => {
  it('shows once and writes the account flag and the device flag before it shows (AC-D1)', async () => {
    const { result } = renderHook(() => useFirstRunHint(options))
    await waitFor(() => expect(result.current.shown).toBe(true))
    expect(savePreference).toHaveBeenCalledWith(database, 'owner-1', 'game.review.swipe_hint_seen', true)
    expect(window.localStorage.getItem('test-hint')).toBe('1')
    result.current.dismiss()
    await waitFor(() => expect(result.current.shown).toBe(false))
  })

  it('stays hidden when another device of the account has seen it (AC-D2)', async () => {
    readPreferences.mockResolvedValue({ 'game.review.swipe_hint_seen': true })
    const { result } = renderHook(() => useFirstRunHint(options))
    await waitFor(() => expect(result.current.settled).toBe(true))
    expect(result.current.shown).toBe(false)
    expect(savePreference).not.toHaveBeenCalled()
  })

  it('stays hidden when only this device has the flag (AC-D3)', async () => {
    window.localStorage.setItem('test-hint', '1')
    const { result } = renderHook(() => useFirstRunHint(options))
    await waitFor(() => expect(result.current.settled).toBe(true))
    expect(result.current.shown).toBe(false)
    expect(readPreferences).not.toHaveBeenCalled()
  })

  it('leaves the decision to the account when this device store throws, and treats an unreadable account as seen (AC-D4)', async () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    const shownFirst = renderHook(() => useFirstRunHint(options))
    await waitFor(() => expect(shownFirst.result.current.shown).toBe(true))
    readPreferences.mockRejectedValue(new Error('db'))
    const unreadable = renderHook(() => useFirstRunHint(options))
    await waitFor(() => expect(unreadable.result.current.settled).toBe(true))
    expect(unreadable.result.current.shown).toBe(false)
    spy.mockRestore()
  })

  it('waits while blocked, then asks', async () => {
    const { result, rerender } = renderHook(({ blocked }) => useFirstRunHint({ ...options, blocked }), { initialProps: { blocked: true } })
    expect(result.current.settled).toBe(false)
    expect(readPreferences).not.toHaveBeenCalled()
    rerender({ blocked: false })
    await waitFor(() => expect(result.current.shown).toBe(true))
  })

  it('uses only the device flag without an account (the lab) and honours force', async () => {
    const lab = renderHook(() => useFirstRunHint({ preference: 'game.review.swipe_hint_seen', storageKey: 'test-hint' }))
    await waitFor(() => expect(lab.result.current.shown).toBe(true))
    expect(readPreferences).not.toHaveBeenCalled()
    window.localStorage.setItem('test-hint', '1')
    const forced = renderHook(() => useFirstRunHint({ preference: 'game.review.swipe_hint_seen', storageKey: 'test-hint', force: true }))
    expect(forced.result.current.shown).toBe(true)
  })
})
