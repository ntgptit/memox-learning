import { useEffect } from 'react'

import { warmPublishedMediaUrls } from '@/features/media'
import type { SqlReader } from '@/infrastructure/powersync/sql-statement'
import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { warmLiveRead } from '@/shared/hooks/use-live-read'

import { readContinueReading } from '../data/continue-reading'
import { readCatalogue, readStoryFacets } from '../data/story-repository'

export const readEveryPlace = (database: SqlReader) => readContinueReading(database, -1)

async function readCatalogueAndWarmCovers(database: SqlReader) {
  const catalogue = await readCatalogue(database)
  const client = getSupabaseClient()
  if (client !== null && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
    const coverIds = catalogue.stories.map((story) => story.coverAssetId)
    if (coverIds.some((id) => id !== null)) void warmPublishedMediaUrls(client, coverIds)
  }
  return catalogue
}

export function useWarmStories(database: LocalDatabase | null, enabled: boolean): void {
  useEffect(() => {
    if (database === null || !enabled) return
    void warmLiveRead(database, 'stories:catalogue', readCatalogueAndWarmCovers)
    void warmLiveRead(database, 'stories:facets', readStoryFacets)
    void warmLiveRead(database, 'stories:places', readEveryPlace)
  }, [database, enabled])
}
