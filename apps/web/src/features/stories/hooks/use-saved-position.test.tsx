import { renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { readPositionBackup, writePositionBackup } from '../data/reading-position-backup'
import { START_POSITION } from '../domain/reading-position'

import { useSavedPosition } from './use-saved-position'

const STORED = { ...START_POSITION, chapterId: 'c3', paragraphId: 'p1', readChapterIds: ['c1'], readAt: '2026-12-13T10:00:00.000Z' }
const LATER = { ...START_POSITION, chapterId: 'c3', paragraphId: 'p4', charOffset: 90, readChapterIds: ['c2'], readAt: '2026-12-13T10:05:00.000Z' }

describe('useSavedPosition (STY-18)', () => {
  afterEach(() => localStorage.clear())

  it('keeps each place on the device until the local database has it', async () => {
    let finish: () => void = () => undefined
    const save = vi.fn(() => new Promise<void>((done) => (finish = done)))
    const { result } = renderHook(() => useSavedPosition({ userId: 'u1', storyId: 's1', stored: STORED, save }))
    const pending = result.current.save(LATER)
    expect(readPositionBackup('u1', 's1')).toEqual(LATER)
    finish()
    await pending
    expect(readPositionBackup('u1', 's1')).toBeNull()
  })

  it('reopens at a newer place the closing page did not finish writing, and writes it', async () => {
    writePositionBackup('u1', 's1', LATER)
    const save = vi.fn().mockResolvedValue(undefined)
    const { result } = renderHook(() => useSavedPosition({ userId: 'u1', storyId: 's1', stored: STORED, save }))
    expect(result.current.position).toEqual({ ...LATER, readChapterIds: ['c2', 'c1'] })
    await waitFor(() => expect(readPositionBackup('u1', 's1')).toBeNull())
    expect(save).toHaveBeenCalledWith({ ...LATER, readChapterIds: ['c2', 'c1'] })
  })

  it('drops an older kept place without writing it', async () => {
    writePositionBackup('u1', 's1', { ...LATER, readAt: '2026-12-13T09:00:00.000Z' })
    const save = vi.fn().mockResolvedValue(undefined)
    const { result } = renderHook(() => useSavedPosition({ userId: 'u1', storyId: 's1', stored: STORED, save }))
    expect(result.current.position.paragraphId).toBe('p1')
    await waitFor(() => expect(readPositionBackup('u1', 's1')).toBeNull())
    expect(save).not.toHaveBeenCalled()
  })

  it('waits for the stored place before deciding', () => {
    writePositionBackup('u1', 's1', LATER)
    const save = vi.fn().mockResolvedValue(undefined)
    const { result } = renderHook(() => useSavedPosition({ userId: 'u1', storyId: 's1', stored: null, save }))
    expect(result.current.position).toEqual(START_POSITION)
    expect(save).not.toHaveBeenCalled()
    expect(readPositionBackup('u1', 's1')).toEqual(LATER)
  })
})
