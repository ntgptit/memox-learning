import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead, type LiveRead } from '@/shared/hooks/use-live-read'

import { readCatalogue, STORY_TABLES, type StoryCatalogue } from '../data/story-repository'

export function useStoryCatalogue(attempt: number | null = null): LiveRead<StoryCatalogue> {
  const database = useLocalDatabase()
  return useLiveRead(database, readCatalogue, STORY_TABLES, 50, attempt, 'stories:catalogue')
}
