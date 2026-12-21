import type { SupabaseClient } from '@supabase/supabase-js'

import { createLogger } from '@/shared/logging/logger'

import { readPublishedMediaUrls } from './published-media-urls'

const log = createLogger('published-media-cache')

export const PUBLISHED_MEDIA_STORAGE_KEY = 'memox:published-media-urls:v1'
export const LEGACY_STORY_MEDIA_STORAGE_KEY = 'memox:story-media-urls:v1'
export const MAX_CACHED_MEDIA_URLS = 1000

const cache = new Map<string, string>()
const inflight = new Map<string, Promise<void>>()
const listeners = new Set<() => void>()
let hydrated = false
let version = 0

function readStoredUrls(storage: Storage, key: string): void {
  const raw = storage.getItem(key)
  if (raw === null) return
  const parsed: unknown = JSON.parse(raw)
  if (typeof parsed !== 'object' || parsed === null) return
  for (const [id, url] of Object.entries(parsed)) {
    if (typeof url === 'string' && url.length > 0 && !cache.has(id)) cache.set(id, url)
  }
}

function adoptLegacyStoryUrls(storage: Storage): void {
  if (storage.getItem(LEGACY_STORY_MEDIA_STORAGE_KEY) === null) return
  readStoredUrls(storage, LEGACY_STORY_MEDIA_STORAGE_KEY)
  storage.removeItem(LEGACY_STORY_MEDIA_STORAGE_KEY)
  persist()
}

function hydrate(): void {
  if (hydrated) return
  hydrated = true
  if (typeof window === 'undefined') return
  try {
    readStoredUrls(window.localStorage, PUBLISHED_MEDIA_STORAGE_KEY)
    adoptLegacyStoryUrls(window.localStorage)
  } catch {
    return
  }
}

function persist(): void {
  if (typeof window === 'undefined') return
  try {
    while (cache.size > MAX_CACHED_MEDIA_URLS) {
      const oldest = cache.keys().next().value
      if (oldest === undefined) break
      cache.delete(oldest)
    }
    window.localStorage.setItem(PUBLISHED_MEDIA_STORAGE_KEY, JSON.stringify(Object.fromEntries(cache)))
  } catch {
    return
  }
}

function notify(): void {
  version += 1
  for (const listener of listeners) listener()
}

export function publishedMediaCacheVersion(): number {
  hydrate()
  return version
}

export function subscribePublishedMediaCache(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function readCachedPublishedMediaUrls(ids: readonly string[]): Record<string, string> {
  hydrate()
  const out: Record<string, string> = {}
  for (const id of ids) {
    const url = cache.get(id)
    if (url !== undefined) out[id] = url
  }
  return out
}

export function missingPublishedMediaIds(ids: readonly string[]): string[] {
  hydrate()
  return ids.filter((id) => !cache.has(id) && !inflight.has(id))
}

export async function warmPublishedMediaUrls(client: SupabaseClient, ids: readonly (string | null)[]): Promise<void> {
  hydrate()
  const unique = [...new Set(ids.filter((id): id is string => id !== null && id !== ''))]
  const missing = missingPublishedMediaIds(unique)
  if (missing.length === 0) return

  const task = readPublishedMediaUrls(client, missing)
    .then(
      (urls) => {
        let changed = false
        for (const [id, url] of Object.entries(urls)) {
          if (cache.get(id) !== url) {
            cache.set(id, url)
            changed = true
          }
        }
        if (changed) {
          persist()
          notify()
        }
      },
      (error: unknown) => {
        log.warn('reading the published media addresses failed', error)
      },
    )
    .finally(() => {
      for (const id of missing) {
        if (inflight.get(id) === task) inflight.delete(id)
      }
    })

  for (const id of missing) inflight.set(id, task)
  await task
}

export function clearPublishedMediaCache(): void {
  cache.clear()
  inflight.clear()
  hydrated = false
  version = 0
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(PUBLISHED_MEDIA_STORAGE_KEY)
    } catch {
      return
    }
  }
}
