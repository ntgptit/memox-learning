import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { PUBLISHED_MEDIA_READ_LIMIT, readPublishedMediaUrls } from './published-media-urls'

function clientWith(invoke: ReturnType<typeof vi.fn>): SupabaseClient {
  return { functions: { invoke } } as unknown as SupabaseClient
}

function echoUrls() {
  return vi.fn().mockImplementation(async (_fn: string, { body }: { body: { ids: string[] } }) => ({
    data: { urls: Object.fromEntries(body.ids.map((id) => [id, `https://cdn/${id}`])) },
    error: null,
  }))
}

describe('readPublishedMediaUrls', () => {
  it('returns the published urls and drops malformed entries', async () => {
    const invoke = vi.fn().mockResolvedValue({ data: { urls: { m1: 'https://cdn/m1.webp', m2: 3 } }, error: null })
    await expect(readPublishedMediaUrls(clientWith(invoke), ['m1', 'm2'])).resolves.toEqual({ m1: 'https://cdn/m1.webp' })
    expect(invoke).toHaveBeenCalledWith('media', { body: { action: 'read-urls', ids: ['m1', 'm2'] } })
  })

  it('does not call the server for an empty list and drops duplicates and empty ids', async () => {
    const invoke = echoUrls()
    await expect(readPublishedMediaUrls(clientWith(invoke), [])).resolves.toEqual({})
    await expect(readPublishedMediaUrls(clientWith(invoke), [''])).resolves.toEqual({})
    expect(invoke).not.toHaveBeenCalled()
    await readPublishedMediaUrls(clientWith(invoke), ['a', 'a', '', 'b'])
    expect(invoke).toHaveBeenCalledWith('media', { body: { action: 'read-urls', ids: ['a', 'b'] } })
  })

  it('splits a long list into requests the server accepts', async () => {
    const invoke = echoUrls()
    const ids = Array.from({ length: PUBLISHED_MEDIA_READ_LIMIT * 2 + 1 }, (_, index) => `m${index}`)
    const urls = await readPublishedMediaUrls(clientWith(invoke), ids)
    expect(invoke).toHaveBeenCalledTimes(3)
    for (const [, { body }] of invoke.mock.calls as [string, { body: { ids: string[] } }][]) {
      expect(body.ids.length).toBeLessThanOrEqual(PUBLISHED_MEDIA_READ_LIMIT)
    }
    expect(Object.keys(urls)).toHaveLength(ids.length)
  })

  it('treats a response without urls as no urls', async () => {
    for (const data of [null, { urls: null }, { urls: 1 }]) {
      const invoke = vi.fn().mockResolvedValue({ data, error: null })
      await expect(readPublishedMediaUrls(clientWith(invoke), ['a'])).resolves.toEqual({})
    }
  })

  it('rethrows a transport error and wraps anything else', async () => {
    const failure = new Error('down')
    const invoke = vi.fn().mockResolvedValueOnce({ data: null, error: failure }).mockResolvedValueOnce({ data: null, error: 'bad' })
    await expect(readPublishedMediaUrls(clientWith(invoke), ['a'])).rejects.toBe(failure)
    await expect(readPublishedMediaUrls(clientWith(invoke), ['a'])).rejects.toThrow('reading the media addresses failed')
  })
})
