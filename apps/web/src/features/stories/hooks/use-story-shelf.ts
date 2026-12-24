import { useCallback, useMemo, useState } from 'react'

import { usePublishedMediaUrls } from '@/features/media'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'

import { CONTINUE_READING_TABLES } from '../data/continue-reading'
import type { StoryFacets, StoryTag } from '../data/story-repository'
import type { CatalogueFilter } from '../domain/story-catalogue'
import { buildStoryShelf, type StoryShelf } from '../domain/story-shelf-model'

import { useStoryCatalogue } from './use-story-catalogue'
import { useStoryFacets } from './use-story-facets'
import { readEveryPlace } from './use-warm-stories'

export type StoryShelfData = StoryShelf<StoryTag, StoryFacets['languages'][number]>

export interface UseStoryShelfResult {
  status: 'loading' | 'ready' | 'error'
  shelf: StoryShelfData | null
  retry: () => void
}

export function useStoryShelf(filter: CatalogueFilter): UseStoryShelfResult {
  const [attempt, setAttempt] = useState(0)
  const database = useLocalDatabase()
  const catalogue = useStoryCatalogue(attempt)
  const facets = useStoryFacets(attempt)
  const places = useLiveRead(database, readEveryPlace, CONTINUE_READING_TABLES, 50, attempt, 'stories:places')
  const coverUrls = usePublishedMediaUrls(catalogue.status === 'ready' ? catalogue.data.stories.map((story) => story.coverAssetId) : [])
  const retry = useCallback(() => setAttempt((count) => count + 1), [])

  const shelf = useMemo(() => {
    if (catalogue.status !== 'ready' || facets.status !== 'ready' || places.status !== 'ready') return null
    return buildStoryShelf({ stories: catalogue.data.stories, continueReading: places.data, openedIds: catalogue.data.readingIds, facets: facets.data, filter, coverUrls })
  }, [catalogue, facets, places, filter, coverUrls])

  const failed = catalogue.status === 'error' || facets.status === 'error' || places.status === 'error'
  return { status: failed ? 'error' : shelf === null ? 'loading' : 'ready', shelf, retry }
}
