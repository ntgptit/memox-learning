import { useCallback, useEffect, useRef, useState } from 'react'

import { useAuth } from '@/features/auth'
import { fetchOnlinePaletteEbooks, type OnlinePaletteEbook } from '@/features/ebooks'
import { getSupabaseClient } from '@/infrastructure/supabase/client'

const STORAGE_KEY = 'sb.palette.ebooks.v2'
const LEGACY_STORAGE_KEY = 'sb.palette.ebooks.v1'
export const PALETTE_EBOOKS_TTL_MS = 5 * 60 * 1000
const EMPTY: readonly OnlinePaletteEbook[] = []

interface PaletteEbooksCacheEntry {
  userId: string
  savedAt: number
  items: readonly OnlinePaletteEbook[]
}

let memoryCache: PaletteEbooksCacheEntry | null = null

function isPaletteEbook(entry: unknown): entry is OnlinePaletteEbook {
  return (
    typeof entry === 'object' &&
    entry !== null &&
    typeof (entry as OnlinePaletteEbook).id === 'string' &&
    typeof (entry as OnlinePaletteEbook).title === 'string' &&
    typeof (entry as OnlinePaletteEbook).seriesTitle === 'string'
  )
}

function parseStoredEntry(raw: string): PaletteEbooksCacheEntry | null {
  const parsed = JSON.parse(raw) as unknown
  if (typeof parsed !== 'object' || parsed === null) return null
  const { userId, savedAt, items } = parsed as Record<string, unknown>
  if (typeof userId !== 'string' || typeof savedAt !== 'number' || !Array.isArray(items)) return null
  return { userId, savedAt, items: items.filter(isPaletteEbook) }
}

function readStoredEntry(): PaletteEbooksCacheEntry | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return raw === null ? null : parseStoredEntry(raw)
  } catch {
    return null
  }
}

function isFresh(entry: PaletteEbooksCacheEntry, userId: string, now: number): boolean {
  return entry.userId === userId && now - entry.savedAt >= 0 && now - entry.savedAt < PALETTE_EBOOKS_TTL_MS
}

export function readCachedPaletteEbooks(userId: string | null, now: number = Date.now()): readonly OnlinePaletteEbook[] {
  if (userId === null) return EMPTY
  if (memoryCache !== null && isFresh(memoryCache, userId, now)) return memoryCache.items
  const stored = readStoredEntry()
  if (stored === null || !isFresh(stored, userId, now)) return EMPTY
  memoryCache = stored
  return stored.items
}

function writeCachedPaletteEbooks(userId: string, ebooks: readonly OnlinePaletteEbook[]): void {
  const entry = { userId, savedAt: Date.now(), items: ebooks }
  memoryCache = entry
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entry))
  } catch {
    return
  }
}

export function clearPaletteEbooksCache(): void {
  memoryCache = null
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(STORAGE_KEY)
    window.localStorage.removeItem(LEGACY_STORAGE_KEY)
  } catch {
    return
  }
}

function useSessionUserId(): string | null {
  const { state } = useAuth()
  return state.status === 'signedIn' ? state.session.user.id : null
}

function useClearCacheOnUserChange(userId: string | null): void {
  const lastUserId = useRef<string | null | undefined>(undefined)
  useEffect(() => {
    if (lastUserId.current !== undefined && lastUserId.current !== userId) clearPaletteEbooksCache()
    lastUserId.current = userId
  }, [userId])
}

export function PaletteEbooksSync({ onSync }: { onSync: (items: readonly OnlinePaletteEbook[]) => void }) {
  const client = getSupabaseClient()
  const userId = useSessionUserId()
  const onSyncRef = useRef(onSync)

  useEffect(() => {
    onSyncRef.current = onSync
  })

  useEffect(() => {
    if (client === null || userId === null) return
    const controller = new AbortController()
    void fetchOnlinePaletteEbooks(client)
      .then((items) => {
        if (controller.signal.aborted) return
        writeCachedPaletteEbooks(userId, items)
        onSyncRef.current(items)
      })
      .catch(() => undefined)
    return () => {
      controller.abort()
    }
  }, [client, userId])

  return null
}

function freshSyncedOrCached(synced: PaletteEbooksCacheEntry | null, userId: string | null): readonly OnlinePaletteEbook[] {
  const now = Date.now()
  if (userId !== null && synced !== null && isFresh(synced, userId, now)) return synced.items
  return readCachedPaletteEbooks(userId, now)
}

export function usePaletteEbooksState(): {
  ebooks: readonly OnlinePaletteEbook[]
  sync: (items: readonly OnlinePaletteEbook[]) => void
} {
  const userId = useSessionUserId()
  useClearCacheOnUserChange(userId)
  const [synced, setSynced] = useState<PaletteEbooksCacheEntry | null>(null)
  const sync = useCallback(
    (items: readonly OnlinePaletteEbook[]) => {
      if (userId === null) return
      setSynced((previous) =>
        previous !== null && previous.userId === userId && previous.items === items ? previous : { userId, savedAt: Date.now(), items },
      )
    },
    [userId],
  )
  const ebooks = freshSyncedOrCached(synced, userId)
  return { ebooks, sync }
}
