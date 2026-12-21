import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useStoryLibrarySync } from './use-story-library-sync'

const streams = { fetch: vi.fn(), evict: vi.fn() }
let library: { status: 'ready'; data: string[] } | { status: 'loading' } = { status: 'loading' }

vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => ({}) }))
vi.mock('@/infrastructure/powersync/sync-streams', () => ({ useSyncStreams: () => streams }))
vi.mock('@/shared/hooks/use-live-read', () => ({ useLiveRead: () => library }))

describe('useStoryLibrarySync', () => {
  beforeEach(() => {
    streams.fetch.mockReset().mockResolvedValue(undefined)
    streams.evict.mockReset().mockResolvedValue(undefined)
    library = { status: 'loading' }
  })

  it('keeps the content of each library story and lets it go when the story leaves (ST8)', () => {
    const { rerender } = renderHook(() => useStoryLibrarySync())
    expect(streams.fetch).not.toHaveBeenCalled()

    library = { status: 'ready', data: ['s1', 's2'] }
    rerender()
    expect(streams.fetch.mock.calls.map((call) => call[1])).toEqual([{ story_id: 's1' }, { story_id: 's2' }])

    library = { status: 'ready', data: ['s2'] }
    rerender()
    expect(streams.fetch).toHaveBeenCalledTimes(2)
    expect(streams.evict).toHaveBeenCalledWith('story_content', { story_id: 's1' })
  })
})
