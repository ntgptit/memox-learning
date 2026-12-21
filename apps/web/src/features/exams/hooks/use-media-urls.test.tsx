import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ExamGroup } from '../domain/exam-model'

const readMediaUrls = vi.fn()
const resolveCachedMediaUrls = vi.fn()
const revoke = vi.fn()

vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => ({}) }))
vi.mock('../data/exam-attempts', () => ({ readMediaUrls: (...args: unknown[]) => readMediaUrls(...args), readTrialMediaUrls: vi.fn() }))
vi.mock('../data/exam-media-cache', () => ({ resolveCachedMediaUrls: (...args: unknown[]) => resolveCachedMediaUrls(...args) }))

const { useMediaRead } = await import('./use-media-urls')

const GROUPS = [{ ref: 'g1', skill: 'listening', kind: 'none', body: '', media: { id: 'm1', kind: 'audio' }, audioStartMs: null, instruction: '', example: null, format: null, questions: [] }] as unknown as ExamGroup[]

describe('useMediaRead', () => {
  beforeEach(() => {
    readMediaUrls.mockReset()
    revoke.mockReset()
    resolveCachedMediaUrls.mockReset().mockImplementation((ids: string[]) => Promise.resolve({ urls: {}, missing: ids, revoke }))
  })

  it('reports a failed read and reads again on retry', async () => {
    readMediaUrls.mockRejectedValueOnce(new Error('blocked')).mockResolvedValueOnce({ m1: 'https://media.example/m1.mp3' })
    const { result } = renderHook(() => useMediaRead(GROUPS))
    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('failed'))
    act(() => result.current.retry())
    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.urls).toEqual({ m1: 'https://media.example/m1.mp3' })
    expect(readMediaUrls).toHaveBeenCalledTimes(2)
  })

  it('serves media cached on the device without the network and frees the addresses after', async () => {
    resolveCachedMediaUrls.mockImplementation(() => Promise.resolve({ urls: { m1: 'blob:m1' }, missing: [], revoke }))
    const { result, unmount } = renderHook(() => useMediaRead(GROUPS))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.urls).toEqual({ m1: 'blob:m1' })
    expect(readMediaUrls).not.toHaveBeenCalled()
    unmount()
    expect(revoke).toHaveBeenCalledTimes(1)
  })

  it('reads only the missing media over the network and merges both', async () => {
    const two = [{ ...GROUPS[0], questions: [{ ref: 'q1', number: 1, type: 'mcq', prompt: '', points: 1, media: { id: 'm2', kind: 'image' }, options: [], stemBoxes: [], optionColumns: 1 }] }] as unknown as ExamGroup[]
    resolveCachedMediaUrls.mockImplementation(() => Promise.resolve({ urls: { m1: 'blob:m1' }, missing: ['m2'], revoke }))
    readMediaUrls.mockResolvedValue({ m2: 'https://media.example/m2.png' })
    const { result } = renderHook(() => useMediaRead(two))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.urls).toEqual({ m1: 'blob:m1', m2: 'https://media.example/m2.png' })
    expect(readMediaUrls).toHaveBeenCalledWith({}, ['m2'])
  })
})
