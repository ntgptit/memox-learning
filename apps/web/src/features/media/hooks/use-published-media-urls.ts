import { useEffect, useMemo, useSyncExternalStore } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'

import {
  missingPublishedMediaIds,
  publishedMediaCacheVersion,
  readCachedPublishedMediaUrls,
  subscribePublishedMediaCache,
  warmPublishedMediaUrls,
} from '../data/published-media-cache'

const NONE: Readonly<Record<string, string>> = {}

export function usePublishedMediaUrls(ids: readonly (string | null)[]): Readonly<Record<string, string>> {
  const online = useOnlineStatus()
  const cacheVersion = useSyncExternalStore(subscribePublishedMediaCache, publishedMediaCacheVersion, publishedMediaCacheVersion)
  const key = [...new Set(ids.filter((id): id is string => id !== null && id !== ''))].sort().join(',')

  useEffect(() => {
    const client = getSupabaseClient()
    if (client === null || key === '' || !online) return
    const list = key.split(',')
    if (missingPublishedMediaIds(list).length === 0) return
    void warmPublishedMediaUrls(client, list)
  }, [key, online, cacheVersion])

  return useMemo(() => {
    if (key === '') return NONE
    void cacheVersion
    const resolved = readCachedPublishedMediaUrls(key.split(','))
    return Object.keys(resolved).length === 0 ? NONE : resolved
  }, [key, cacheVersion])
}
