// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  cacheVersionMedia,
  EXAM_MEDIA_INDEX_KEY,
  EXAM_MEDIA_SOFT_WARN_BYTES,
  evictVersionMedia,
  ExamStorageQuotaError,
  inspectOfflineMediaBudget,
  listCachedMediaVersions,
  resolveCachedMediaUrls,
  totalCachedMediaBytes,
} from './exam-media-cache'
import { snapshotMediaIds } from './exam-media-ids'

class FakeCache {
  readonly entries = new Map<string, { body: ArrayBuffer; headers: [string, string][] }>()
  quotaAfter = Number.POSITIVE_INFINITY

  async match(key: string): Promise<Response | undefined> {
    const found = this.entries.get(key)
    return found === undefined ? undefined : new Response(found.body.slice(0), { headers: found.headers })
  }

  async put(key: string, response: Response): Promise<void> {
    const body = await response.arrayBuffer()
    if (this.entries.size >= this.quotaAfter) {
      const error = new Error('full')
      error.name = 'QuotaExceededError'
      throw error
    }
    this.entries.set(key, { body, headers: [...response.headers.entries()] })
  }

  async delete(key: string): Promise<boolean> {
    return this.entries.delete(key)
  }
}

let cache: FakeCache
const fetchMock = vi.fn()

beforeEach(() => {
  cache = new FakeCache()
  vi.stubGlobal('caches', { open: () => Promise.resolve(cache) })
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockImplementation((url: string) => (url.includes('broken') ? Promise.resolve(new Response('', { status: 404 })) : Promise.resolve(new Response('x'.repeat(url.length), { headers: { 'content-type': 'audio/mpeg' } }))))
  let made = 0
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: vi.fn(() => `blob:media-${(made += 1)}`), revokeObjectURL: vi.fn() }))
})

afterEach(() => {
  vi.unstubAllGlobals()
  fetchMock.mockReset()
  localStorage.clear()
})

describe('exam media cache', () => {
  it('caches the media of a version, counts failures and keeps an index', async () => {
    const progress = vi.fn()
    const outcome = await cacheVersionMedia({ m1: 'https://r2/m1', m2: 'https://r2/broken' }, 'v1', { onProgress: progress })
    expect(outcome).toEqual({ bytes: 'https://r2/m1'.length, cachedCount: 1, failedCount: 1 })
    expect(progress).toHaveBeenLastCalledWith(expect.objectContaining({ versionId: 'v1', total: 2, done: 2 }))
    expect(listCachedMediaVersions()).toEqual([expect.objectContaining({ versionId: 'v1', mediaCount: 1, bytes: 13 })])
    expect(totalCachedMediaBytes()).toBe(13)
  })

  it('resolves cached media without the network and revokes its addresses once', async () => {
    await cacheVersionMedia({ m1: 'https://r2/m1' }, 'v1')
    fetchMock.mockClear()
    const resolved = await resolveCachedMediaUrls(['m1', 'm9'])
    expect(resolved.urls).toEqual({ m1: 'blob:media-1' })
    expect(resolved.missing).toEqual(['m9'])
    expect(fetchMock).not.toHaveBeenCalled()
    resolved.revoke()
    resolved.revoke()
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1)
  })

  it('evicts only the media no other cached version uses', async () => {
    await cacheVersionMedia({ shared: 'https://r2/shared', own: 'https://r2/own' }, 'v1')
    await cacheVersionMedia({ shared: 'https://r2/shared' }, 'v2')
    await evictVersionMedia('v1')
    expect([...cache.entries.keys()]).toEqual(['/__memox-exam-media/shared'])
    expect(listCachedMediaVersions().map((entry) => entry.versionId)).toEqual(['v2'])
    await evictVersionMedia('v2')
    expect(cache.entries.size).toBe(0)
    expect(localStorage.getItem(EXAM_MEDIA_INDEX_KEY)).toBeNull()
  })

  it('throws a quota error and removes what it wrote for that version', async () => {
    await cacheVersionMedia({ keep: 'https://r2/keep' }, 'v0')
    cache.quotaAfter = 2
    await expect(cacheVersionMedia({ a: 'https://r2/a', b: 'https://r2/b', c: 'https://r2/c' }, 'v1')).rejects.toBeInstanceOf(ExamStorageQuotaError)
    expect([...cache.entries.keys()]).toEqual(['/__memox-exam-media/keep'])
    expect(listCachedMediaVersions().map((entry) => entry.versionId)).toEqual(['v0'])
  })

  it('stops when aborted', async () => {
    const controller = new AbortController()
    controller.abort()
    await expect(cacheVersionMedia({ a: 'https://r2/a' }, 'v1', { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' })
    expect(listCachedMediaVersions()).toEqual([])
  })

  it('warns past the soft limit but never blocks, and reads the device quota', async () => {
    vi.stubGlobal('navigator', { storage: { estimate: () => Promise.resolve({ quota: 1000, usage: 400 }) } })
    expect(await inspectOfflineMediaBudget(EXAM_MEDIA_SOFT_WARN_BYTES + 1)).toEqual({ usedBytes: 0, additionalBytes: EXAM_MEDIA_SOFT_WARN_BYTES + 1, exceedsSoftLimit: true, quotaExceeded: true, remainingBytes: 600 })
    expect(await inspectOfflineMediaBudget(10)).toMatchObject({ exceedsSoftLimit: false, quotaExceeded: false })
  })

  it('holds one lock shared by every tab while it changes the cache', async () => {
    const held: string[] = []
    let queue: Promise<unknown> = Promise.resolve()
    const request = vi.fn((name: string, work: () => Promise<unknown>) => {
      held.push(name)
      const run = queue.then(work)
      queue = run.catch(() => undefined)
      return run
    })
    vi.stubGlobal('navigator', { ...navigator, locks: { request } })
    await Promise.all([cacheVersionMedia({ a: 'https://r2/a.mp3' }, 'v1'), evictVersionMedia('v1'), cacheVersionMedia({ b: 'https://r2/b.mp3' }, 'v2')])
    expect(held).toEqual(['memox-exam-media', 'memox-exam-media', 'memox-exam-media'])
    expect(listCachedMediaVersions().map((item) => item.versionId)).toEqual(['v2'])
  })

  it('works as a no-op without Cache Storage', async () => {
    vi.stubGlobal('caches', undefined)
    expect(await cacheVersionMedia({ a: 'https://r2/a' }, 'v1')).toEqual({ bytes: 0, cachedCount: 0, failedCount: 1 })
    expect((await resolveCachedMediaUrls(['a'])).missing).toEqual(['a'])
    await evictVersionMedia('v1')
  })
})

describe('snapshot media ids', () => {
  it('collects the media of groups, questions and options once', () => {
    const snapshot = { groups: [{ media: { id: 'a', kind: 'audio' }, questions: [{ media: null, options: [{ media: { id: 'b', kind: 'image' } }, { media: { id: 'a', kind: 'audio' } }] }] }, 'junk'] }
    expect(snapshotMediaIds(snapshot)).toEqual(['a', 'b'])
    expect(snapshotMediaIds(null)).toEqual([])
  })
})
