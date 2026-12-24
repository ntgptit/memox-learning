import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead, type LiveRead } from '@/shared/hooks/use-live-read'

import { readStoryFacets, STORY_FACET_TABLES, type StoryFacets } from '../data/story-repository'

export function useStoryFacets(attempt: number | null = null): LiveRead<StoryFacets> {
  const database = useLocalDatabase()
  return useLiveRead(database, readStoryFacets, STORY_FACET_TABLES, 50, attempt, 'stories:facets')
}
