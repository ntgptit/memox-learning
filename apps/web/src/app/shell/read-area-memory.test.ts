// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { lastReadHub, READ_HUB_STORAGE_KEY, readHubOfPath, rememberReadHub, useReadHub } from './read-area-memory'

describe('the reading hub memory', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('knows the reading hub of a path, its pages below included', () => {
    expect(readHubOfPath('/ebooks')).toBe('/ebooks')
    expect(readHubOfPath('/ebooks/eb1/chapters/ch1')).toBe('/ebooks')
    expect(readHubOfPath('/stories/s1')).toBe('/stories')
    expect(readHubOfPath('/storiesx')).toBeNull()
    expect(readHubOfPath('/study')).toBeNull()
  })

  it('starts on the books and remembers the last hub', () => {
    expect(lastReadHub()).toBe('/ebooks')
    rememberReadHub('/stories')
    expect(window.localStorage.getItem(READ_HUB_STORAGE_KEY)).toBe('/stories')
    expect(lastReadHub()).toBe('/stories')
  })

  it('falls back to the books on an unknown value or a storage that refuses', () => {
    window.localStorage.setItem(READ_HUB_STORAGE_KEY, '/decks')
    expect(lastReadHub()).toBe('/ebooks')
    const broken = { getItem: vi.fn(() => { throw new Error('blocked') }), setItem: vi.fn(() => { throw new Error('blocked') }) }
    expect(lastReadHub(broken)).toBe('/ebooks')
    expect(() => rememberReadHub('/stories', broken)).not.toThrow()
    expect(lastReadHub(null)).toBe('/ebooks')
  })
})

describe('useReadHub', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('points the Read tab at the hub being read, and keeps it after leaving', () => {
    const { result, rerender } = renderHook(({ pathname }) => useReadHub(pathname), { initialProps: { pathname: '/study' } })
    expect(result.current).toBe('/ebooks')
    rerender({ pathname: '/stories/s1/chapters/c1' })
    expect(result.current).toBe('/stories')
    rerender({ pathname: '/decks' })
    expect(result.current).toBe('/stories')
    expect(window.localStorage.getItem(READ_HUB_STORAGE_KEY)).toBe('/stories')
  })

  it('opens on the hub remembered from an earlier visit', () => {
    window.localStorage.setItem(READ_HUB_STORAGE_KEY, '/stories')
    expect(renderHook(() => useReadHub('/study')).result.current).toBe('/stories')
  })
})
