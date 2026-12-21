import { useEffect, useRef } from 'react'

import { STORY_CONTENT_STREAM } from '@/infrastructure/powersync/sync-stream-names'
import { useSyncStreams } from '@/infrastructure/powersync/sync-streams'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { createLogger } from '@/shared/logging/logger'

import { readLibraryStoryIds } from '../data/story-repository'

const log = createLogger('story-library-sync')

export const LIBRARY_CONTENT_TTL_SECONDS = 365 * 24 * 60 * 60

export function useStoryLibrarySync(): void {
  const database = useLocalDatabase()
  const streams = useSyncStreams()
  const library = useLiveRead(database, readLibraryStoryIds, ['user_story_library'], 200)
  const kept = useRef(new Set<string>())

  useEffect(() => {
    if (streams === null || library.status !== 'ready') return
    const wanted = new Set(library.data)
    for (const storyId of wanted) {
      if (kept.current.has(storyId)) continue
      kept.current.add(storyId)
      streams.fetch(STORY_CONTENT_STREAM, { story_id: storyId }, LIBRARY_CONTENT_TTL_SECONDS).catch((error: unknown) => {
        kept.current.delete(storyId)
        log.warn('story content download failed', { error: error instanceof Error ? error.message : String(error) })
      })
    }
    for (const storyId of [...kept.current]) {
      if (wanted.has(storyId)) continue
      kept.current.delete(storyId)
      streams.evict(STORY_CONTENT_STREAM, { story_id: storyId }).catch((error: unknown) => {
        log.warn('story content eviction failed', { error: error instanceof Error ? error.message : String(error) })
      })
    }
  }, [streams, library])
}
