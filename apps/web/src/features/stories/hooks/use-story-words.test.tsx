import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useStoryWords } from './use-story-words'

const database = { name: 'local' }
const liveRead = vi.fn()

vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => database }))
vi.mock('@/shared/hooks/use-live-read', () => ({ useLiveRead: (...args: unknown[]) => liveRead(...args) }))

describe('useStoryWords', () => {
  beforeEach(() => {
    liveRead.mockReset().mockReturnValue({ status: 'loading' })
  })

  it('does not read before the reading language is known (review focus 1)', () => {
    renderHook(() => useStoryWords('s1', { status: 'pending' }))
    expect(liveRead.mock.calls.at(-1)?.[0]).toBeNull()
  })

  it('reads the words of the reading language (STY-79)', () => {
    renderHook(() => useStoryWords('s1', { status: 'ready', id: 901 }))
    expect(liveRead.mock.calls.at(-1)?.[0]).toBe(database)
    expect(String(liveRead.mock.calls.at(-1)?.[4])).toContain('901')
  })
})
