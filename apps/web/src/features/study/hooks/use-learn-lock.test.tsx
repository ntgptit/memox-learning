// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const acquire = vi.fn()
vi.mock('@/shared/lib/exclusive-lock', () => ({ acquireExclusiveLock: (...args: unknown[]) => acquire(...args) }))

import { learnLockName, useLearnLock } from './use-learn-lock'

function fakeLock() {
  let lose: () => void = () => undefined
  const lost = new Promise<void>((resolve) => {
    lose = resolve
  })
  return { lost, release: vi.fn(), lose }
}

beforeEach(() => acquire.mockReset())

describe('learnLockName', () => {
  it('is per account and per scope (deck, or the root of a language pair)', () => {
    expect(learnLockName('u1', 'deck-1')).toBe('studybloom.learn.u1.deck:deck-1')
    expect(learnLockName('u1', { firstLanguageId: 1, secondLanguageId: 2 })).toBe('studybloom.learn.u1.root:1:2')
  })
})

describe('useLearnLock', () => {
  it('holds the lock, may write, and gives it up when the screen goes away (AC-M1)', async () => {
    const lock = fakeLock()
    acquire.mockResolvedValue(lock)
    const { result, unmount } = renderHook(() => useLearnLock('n'))
    expect(result.current.status).toBe('pending')
    await waitFor(() => expect(result.current.status).toBe('held'))
    expect(result.current.mayWrite()).toBe(true)
    unmount()
    expect(lock.release).toHaveBeenCalledTimes(1)
  })

  it('is busy when another tab holds it, and takes over on request (AC-M2)', async () => {
    const lock = fakeLock()
    acquire.mockResolvedValueOnce(null).mockResolvedValueOnce(lock)
    const { result } = renderHook(() => useLearnLock('n'))
    await waitFor(() => expect(result.current.status).toBe('busy'))
    expect(result.current.mayWrite()).toBe(false)
    await act(() => result.current.takeOver())
    expect(acquire).toHaveBeenLastCalledWith('n', { steal: true })
    expect(result.current.status).toBe('held')
  })

  it('turns lost at once when another tab steals it, and stops writing before any render (AC-M2, AC-M3)', async () => {
    const lock = fakeLock()
    acquire.mockResolvedValue(lock)
    const { result } = renderHook(() => useLearnLock('n'))
    await waitFor(() => expect(result.current.status).toBe('held'))
    await act(async () => {
      lock.lose()
      await Promise.resolve()
    })
    expect(result.current.mayWrite()).toBe(false)
    await waitFor(() => expect(result.current.status).toBe('lost'))
  })

  it('releases a lock granted after the screen was already gone', async () => {
    const lock = fakeLock()
    let grant: (value: unknown) => void = () => undefined
    acquire.mockReturnValue(new Promise((resolve) => (grant = resolve)))
    const { unmount } = renderHook(() => useLearnLock('n'))
    await waitFor(() => expect(acquire).toHaveBeenCalled())
    unmount()
    grant(lock)
    await waitFor(() => expect(lock.release).toHaveBeenCalledTimes(1))
  })
})
