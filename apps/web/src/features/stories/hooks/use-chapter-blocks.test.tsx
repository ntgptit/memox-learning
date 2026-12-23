import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ReadingLanguage } from '../domain/story-languages'

import { useChapterBlocks } from './use-chapter-blocks'

const database = { name: 'local' }
const liveRead = vi.fn()
const fetchChapterParagraphs = vi.fn()
const client = { name: 'client' }

vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => database }))
vi.mock('@/shared/hooks/use-online-status', () => ({ useOnlineStatus: () => true }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/hooks/use-live-read', () => ({ useLiveRead: (...args: unknown[]) => liveRead(...args) }))
vi.mock('../data/story-rpc', () => ({ fetchChapterParagraphs: (...args: unknown[]) => fetchChapterParagraphs(...args) }))

describe('useChapterBlocks', () => {
  beforeEach(() => {
    liveRead.mockReset().mockReturnValue({ status: 'ready', data: [] })
    fetchChapterParagraphs.mockReset().mockResolvedValue([])
  })

  it('waits for the reading language without reading or calling the server (review focus 1)', () => {
    liveRead.mockReturnValue({ status: 'loading' })
    const { result } = renderHook(() => useChapterBlocks('c1', { status: 'pending' }))
    expect(result.current).toEqual({ status: 'loading' })
    expect(liveRead.mock.calls.at(-1)?.[0]).toBeNull()
    expect(fetchChapterParagraphs).not.toHaveBeenCalled()
  })

  it('reads the device and the server in the reading language, again when it changes (STY-73)', async () => {
    let language: ReadingLanguage = { status: 'ready', id: 901 }
    const { rerender } = renderHook(() => useChapterBlocks('c1', language))
    expect(liveRead.mock.calls.at(-1)?.[0]).toBe(database)
    expect(String(liveRead.mock.calls.at(-1)?.[4])).toContain('901')
    await waitFor(() => expect(fetchChapterParagraphs).toHaveBeenCalledWith(client, 'c1', 901))

    language = { status: 'ready', id: 900 }
    rerender()
    expect(String(liveRead.mock.calls.at(-1)?.[4])).toContain('900')
    await waitFor(() => expect(fetchChapterParagraphs).toHaveBeenCalledWith(client, 'c1', 900))
  })

  it('returns the same chapter while the rows stay the same, so the reader is not drawn again on every scroll step', () => {
    const data = [{ id: 'p1', chapter_id: 'c1', position: 1, kind: 'text', body: '{"text":"Hi"}', asset_id: null, caption: null, translation: null, terms: [] }]
    liveRead.mockReturnValue({ status: 'ready', data })
    const { result, rerender } = renderHook(() => useChapterBlocks('c1', { status: 'ready', id: 900 }))
    const first = result.current
    expect(first).toMatchObject({ status: 'ready', source: 'device' })
    rerender()
    expect(result.current).toBe(first)
  })
})
