import { useCallback } from 'react'

import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead, type LiveRead } from '@/shared/hooks/use-live-read'

import { readStory, STORY_TABLES, type StoryDetail } from '../data/story-repository'

export function useStoryDetail(storyId: string): LiveRead<StoryDetail | null> {
  const database = useLocalDatabase()
  const load = useCallback((db: Parameters<typeof readStory>[0]) => readStory(db, storyId), [storyId])
  return useLiveRead(database, load, STORY_TABLES, 50, storyId, `stories:detail:${storyId}`)
}
