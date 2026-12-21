import { z } from 'zod'

import { browserDraftStorage } from '@/shared/lib/device-draft'

import { parseStoredJson, recordKeeping } from '../domain/stored-json'

export const EXAM_MEDIA_CACHE_NAME = 'memox-exam-media-v1'
export const EXAM_MEDIA_INDEX_KEY = 'memox:exam-media-index:v1'
export const EXAM_MEDIA_SOFT_WARN_BYTES = 500 * 1024 * 1024

const REQUEST_PATH = '/__memox-exam-media/'
const BYTES_HEADER = 'x-memox-bytes'
const PARALLEL_FETCHES = 3

export class ExamStorageQuotaError extends Error {
  constructor(message = 'the device has no room left for the exam media') {
    super(message)
    this.name = 'ExamStorageQuotaError'
  }
}

export interface CachedVersionEntry {
  mediaIds: string[]
  bytes: number
  cachedAt: string
  complete?: boolean
}

export type ExamMediaIndex = Record<string, CachedVersionEntry>

export interface MediaCacheProgress {
  versionId: string
  total: number
  done: number
  cachedCount: number
  failedCount: number
  bytes: number
}

export interface MediaCacheOutcome {
  bytes: number
  cachedCount: number
  failedCount: number
}

export interface OfflineMediaBudget {
  usedBytes: number
  additionalBytes: number
  exceedsSoftLimit: boolean
  quotaExceeded: boolean
  remainingBytes: number | null
}

export interface CachedMediaUrls {
  urls: Record<string, string>
  missing: string[]
  revoke: () => void
}

function requestOf(mediaId: string): string {
  return `${REQUEST_PATH}${encodeURIComponent(mediaId)}`
}

async function openCache(): Promise<Cache | null> {
  try {
    if (typeof caches === 'undefined') return null
    return await caches.open(EXAM_MEDIA_CACHE_NAME)
  } catch {
    return null
  }
}

const cachedEntry = z.object({
  mediaIds: z.array(z.string()),
  bytes: z.number(),
  cachedAt: z.string(),
  complete: z.boolean().optional().catch(undefined),
})

const mediaIndex = recordKeeping(cachedEntry)

export function readMediaIndex(): ExamMediaIndex {
  try {
    return parseStoredJson(mediaIndex, browserDraftStorage()?.getItem(EXAM_MEDIA_INDEX_KEY), {})
  } catch {
    return {}
  }
}

function writeMediaIndex(index: ExamMediaIndex): void {
  const storage = browserDraftStorage()
  if (storage === null) return
  if (Object.keys(index).length === 0) storage.removeItem(EXAM_MEDIA_INDEX_KEY)
  else storage.setItem(EXAM_MEDIA_INDEX_KEY, JSON.stringify(index))
}

let mutationQueue: Promise<unknown> = Promise.resolve()

const MUTATION_LOCK = 'memox-exam-media'

function serializeMutation<T>(work: () => Promise<T>): Promise<T> {
  const locks = globalThis.navigator?.locks
  if (locks !== undefined) return locks.request(MUTATION_LOCK, work)
  const next = mutationQueue.catch(() => undefined).then(work)
  mutationQueue = next
  return next
}

function referencedIds(index: ExamMediaIndex, exceptVersionId: string): Set<string> {
  return new Set(Object.entries(index).flatMap(([versionId, entry]) => (versionId === exceptVersionId ? [] : entry.mediaIds)))
}

export function listCachedMediaVersions(): ReadonlyArray<{ versionId: string; bytes: number; mediaCount: number; cachedAt: string }> {
  return Object.entries(readMediaIndex())
    .map(([versionId, entry]) => ({ versionId, bytes: entry.bytes, mediaCount: entry.mediaIds.length, cachedAt: entry.cachedAt }))
    .toSorted((a, b) => b.cachedAt.localeCompare(a.cachedAt))
}

export function cachedVersionEntry(versionId: string): CachedVersionEntry | null {
  return readMediaIndex()[versionId] ?? null
}

export function totalCachedMediaBytes(): number {
  return Object.values(readMediaIndex()).reduce((sum, entry) => sum + entry.bytes, 0)
}

export async function inspectOfflineMediaBudget(additionalBytes = 0): Promise<OfflineMediaBudget> {
  const usedBytes = totalCachedMediaBytes()
  const extra = Math.max(0, Number.isFinite(additionalBytes) ? additionalBytes : 0)
  let remainingBytes: number | null = null
  try {
    const estimate = await globalThis.navigator?.storage?.estimate?.()
    if (estimate !== undefined && typeof estimate.quota === 'number' && typeof estimate.usage === 'number') remainingBytes = Math.max(0, estimate.quota - estimate.usage)
  } catch {
    remainingBytes = null
  }
  return {
    usedBytes,
    additionalBytes: extra,
    exceedsSoftLimit: usedBytes + extra > EXAM_MEDIA_SOFT_WARN_BYTES,
    quotaExceeded: remainingBytes !== null && extra > remainingBytes,
    remainingBytes,
  }
}

function isQuotaError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && ((error as { name?: unknown }).name === 'QuotaExceededError' || (error as { code?: unknown }).code === 22)
}

function isAborted(signal: AbortSignal | undefined): boolean {
  return signal?.aborted === true
}

function abortError(): Error {
  const error = new Error('caching the exam media was stopped')
  error.name = 'AbortError'
  return error
}

async function storedBytes(response: Response): Promise<number> {
  const header = Number(response.headers.get(BYTES_HEADER))
  if (Number.isFinite(header) && header > 0) return header
  return (await response.blob()).size
}

async function bytesOf(cache: Cache, ids: readonly string[]): Promise<number> {
  let total = 0
  for (const id of ids) {
    const found = await cache.match(requestOf(id))
    if (found !== undefined) total += await storedBytes(found)
  }
  return total
}

async function dropUnreferenced(cache: Cache, ids: Iterable<string>, keep: ReadonlySet<string>): Promise<void> {
  for (const id of ids) {
    if (keep.has(id)) continue
    try {
      await cache.delete(requestOf(id))
    } catch {
      continue
    }
  }
}

export async function cacheVersionMedia(
  urls: Readonly<Record<string, string>>,
  versionId: string,
  options: { signal?: AbortSignal; expectedCount?: number; onProgress?: (progress: MediaCacheProgress) => void } = {},
): Promise<MediaCacheOutcome> {
  return serializeMutation(async () => {
    const { signal, expectedCount, onProgress } = options
    const entries = Object.entries(urls)
    const opened = await openCache()
    if (opened === null) return { bytes: 0, cachedCount: 0, failedCount: entries.length }
    const cache: Cache = opened
    const progress: MediaCacheProgress = { versionId, total: entries.length, done: 0, cachedCount: 0, failedCount: 0, bytes: 0 }
    const cachedIds: string[] = []
    const written = new Set<string>()
    let stop: Error | null = null
    const report = () => onProgress?.({ ...progress })

    async function cacheOne(mediaId: string, url: string): Promise<void> {
      const existing = await cache.match(requestOf(mediaId))
      if (existing !== undefined) {
        progress.bytes += await storedBytes(existing)
        return
      }
      const response = await fetch(url, { signal })
      if (!response.ok) throw new Error(`media ${mediaId} answered ${response.status}`)
      const blob = await response.blob()
      if (isAborted(signal)) throw abortError()
      const headers = { 'content-type': blob.type || response.headers.get('content-type') || 'application/octet-stream', [BYTES_HEADER]: String(blob.size) }
      await cache.put(requestOf(mediaId), new Response(blob, { headers }))
      written.add(mediaId)
      progress.bytes += blob.size
    }

    const queue = [...entries]
    async function worker(): Promise<void> {
      for (let next = queue.shift(); next !== undefined && stop === null; next = queue.shift()) {
        if (isAborted(signal)) {
          stop = abortError()
          return
        }
        const [mediaId, url] = next
        try {
          await cacheOne(mediaId, url)
          cachedIds.push(mediaId)
          progress.cachedCount += 1
        } catch (error) {
          if (isQuotaError(error)) stop = new ExamStorageQuotaError()
          else if (isAborted(signal)) stop = abortError()
          else progress.failedCount += 1
        }
        progress.done += 1
        report()
      }
    }

    report()
    await Promise.all(Array.from({ length: Math.min(PARALLEL_FETCHES, Math.max(1, entries.length)) }, () => worker()))
    if (stop === null && isAborted(signal)) stop = abortError()
    const index = readMediaIndex()
    if (stop !== null) {
      await dropUnreferenced(cache, written, new Set([...referencedIds(index, versionId), ...(index[versionId]?.mediaIds ?? [])]))
      throw stop
    }
    if (cachedIds.length > 0) {
      const previous = index[versionId]?.mediaIds ?? []
      const mediaIds = [...new Set([...previous.filter((id) => urls[id] === undefined), ...cachedIds])].toSorted()
      const bytes = mediaIds.length === cachedIds.length ? progress.bytes : await bytesOf(cache, mediaIds)
      const required = expectedCount ?? entries.length
      const complete = progress.failedCount === 0 && cachedIds.length >= required
      try {
        writeMediaIndex({ ...readMediaIndex(), [versionId]: { mediaIds, bytes, cachedAt: new Date().toISOString(), complete } })
      } catch (error) {
        await dropUnreferenced(cache, written, new Set([...referencedIds(index, versionId), ...previous]))
        throw isQuotaError(error) ? new ExamStorageQuotaError() : error
      }
    }
    return { bytes: progress.bytes, cachedCount: progress.cachedCount, failedCount: progress.failedCount }
  })
}

export async function evictVersionMedia(versionId: string): Promise<void> {
  return serializeMutation(async () => {
    const index = readMediaIndex()
    const entry = index[versionId]
    if (entry === undefined) return
    const { [versionId]: _removed, ...rest } = index
    try {
      writeMediaIndex(rest)
    } catch {
      return
    }
    const cache = await openCache()
    if (cache !== null) await dropUnreferenced(cache, entry.mediaIds, referencedIds(rest, versionId))
  })
}

export async function resolveCachedMediaUrls(mediaIds: readonly string[]): Promise<CachedMediaUrls> {
  const urls: Record<string, string> = {}
  const missing: string[] = []
  const made: string[] = []
  const cache = await openCache()
  const canMakeUrls = typeof URL.createObjectURL === 'function'
  for (const id of new Set(mediaIds)) {
    try {
      const found = cache === null || !canMakeUrls ? undefined : await cache.match(requestOf(id))
      if (found === undefined) {
        missing.push(id)
        continue
      }
      const url = URL.createObjectURL(await found.blob())
      made.push(url)
      urls[id] = url
    } catch {
      missing.push(id)
    }
  }
  let revoked = false
  const revoke = () => {
    if (revoked) return
    revoked = true
    for (const url of made) {
      try {
        URL.revokeObjectURL(url)
      } catch {
        continue
      }
    }
  }
  return { urls, missing, revoke }
}
