// @vitest-environment jsdom
import type { SupabaseClient } from '@supabase/supabase-js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  clearPublishedMediaCache,
  LEGACY_STORY_MEDIA_STORAGE_KEY,
  missingPublishedMediaIds,
  PUBLISHED_MEDIA_STORAGE_KEY,
  readCachedPublishedMediaUrls,
  subscribePublishedMediaCache,
  warmPublishedMediaUrls,
} from './published-media-cache'

function mockClient(urls: Record<string, string>) {
  const invoke = vi.fn().mockImplementation(async (_fn: string, { body }: { body: { ids: string[] } }) => {
    const subset: Record<string, string> = {}
    for (const id of body.ids) {
      if (urls[id] !== undefined) subset[id] = urls[id]
    }
    return { data: { urls: subset }, error: null }
  })
  return { client: { functions: { invoke } } as unknown as SupabaseClient, invoke }
}

describe('published-media-cache', () => {
  afterEach(() => {
    clearPublishedMediaCache()
    window.localStorage.clear()
  })

  it('fetches missing ids once, caches in memory and localStorage, and skips repeat network calls', async () => {
    const { client, invoke } = mockClient({ a1: 'https://cdn/a1.webp', a2: 'https://cdn/a2.webp' })
    const notified = vi.fn()
    const unsubscribe = subscribePublishedMediaCache(notified)

    await warmPublishedMediaUrls(client, ['a1', 'a2', null])
    expect(invoke).toHaveBeenCalledTimes(1)
    expect(notified).toHaveBeenCalledTimes(1)
    expect(readCachedPublishedMediaUrls(['a1', 'a2'])).toEqual({
      a1: 'https://cdn/a1.webp',
      a2: 'https://cdn/a2.webp',
    })
    expect(missingPublishedMediaIds(['a1', 'a2'])).toEqual([])
    expect(JSON.parse(window.localStorage.getItem(PUBLISHED_MEDIA_STORAGE_KEY) ?? '{}')).toEqual({
      a1: 'https://cdn/a1.webp',
      a2: 'https://cdn/a2.webp',
    })

    await warmPublishedMediaUrls(client, ['a1', 'a2'])
    expect(invoke).toHaveBeenCalledTimes(1)
    unsubscribe()
  })

  it('fetches only missing ids when some covers are already cached', async () => {
    const { client, invoke } = mockClient({
      a1: 'https://cdn/a1.webp',
      a2: 'https://cdn/a2.webp',
    })
    await warmPublishedMediaUrls(client, ['a1'])
    await warmPublishedMediaUrls(client, ['a1', 'a2'])

    expect(invoke).toHaveBeenCalledTimes(2)
    expect(invoke).toHaveBeenNthCalledWith(2, 'media', { body: { action: 'read-urls', ids: ['a2'] } })
    expect(readCachedPublishedMediaUrls(['a1', 'a2'])).toEqual({
      a1: 'https://cdn/a1.webp',
      a2: 'https://cdn/a2.webp',
    })
  })

  it('deduplicates concurrent warm requests for the same ids', async () => {
    const { client, invoke } = mockClient({ a1: 'https://cdn/a1.webp' })
    await Promise.all([warmPublishedMediaUrls(client, ['a1']), warmPublishedMediaUrls(client, ['a1'])])
    expect(invoke).toHaveBeenCalledTimes(1)
  })

  it('restores addresses saved on an earlier visit without calling the server', async () => {
    window.localStorage.setItem(PUBLISHED_MEDIA_STORAGE_KEY, JSON.stringify({ a1: 'https://cdn/a1.webp', bad: 3 }))
    const { client, invoke } = mockClient({})
    await warmPublishedMediaUrls(client, ['a1'])
    expect(invoke).not.toHaveBeenCalled()
    expect(readCachedPublishedMediaUrls(['a1', 'bad'])).toEqual({ a1: 'https://cdn/a1.webp' })
  })

  it('takes over the addresses kept under the old story key and removes that key', () => {
    window.localStorage.setItem(LEGACY_STORY_MEDIA_STORAGE_KEY, JSON.stringify({ s1: 'https://cdn/s1.webp' }))
    expect(readCachedPublishedMediaUrls(['s1'])).toEqual({ s1: 'https://cdn/s1.webp' })
    expect(window.localStorage.getItem(LEGACY_STORY_MEDIA_STORAGE_KEY)).toBeNull()
    expect(JSON.parse(window.localStorage.getItem(PUBLISHED_MEDIA_STORAGE_KEY) ?? '{}')).toEqual({ s1: 'https://cdn/s1.webp' })
  })

  it('keeps a failed read out of the cache so a later visit can try again', async () => {
    const invoke = vi.fn().mockResolvedValueOnce({ data: null, error: new Error('down') }).mockResolvedValueOnce({ data: { urls: { a1: 'https://cdn/a1.webp' } }, error: null })
    const client = { functions: { invoke } } as unknown as SupabaseClient
    await warmPublishedMediaUrls(client, ['a1'])
    expect(missingPublishedMediaIds(['a1'])).toEqual(['a1'])
    await warmPublishedMediaUrls(client, ['a1'])
    expect(readCachedPublishedMediaUrls(['a1'])).toEqual({ a1: 'https://cdn/a1.webp' })
  })
})
