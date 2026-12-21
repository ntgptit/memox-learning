import { useCallback } from 'react'

import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead, type LiveRead } from '@/shared/hooks/use-live-read'

import { readStoryWords, STORY_WORD_TABLES } from '../data/story-word-cards'
import type { ReadingLanguage } from '../domain/story-languages'
import type { StoryWord } from '../domain/story-words'

export function useStoryWords(storyId: string, language: ReadingLanguage): LiveRead<StoryWord[]> {
  const localDatabase = useLocalDatabase()
  const languageId = language.status === 'ready' ? language.id : null
  const database = language.status === 'ready' ? localDatabase : null
  const load = useCallback((db: Parameters<typeof readStoryWords>[0]) => readStoryWords(db, storyId, languageId), [storyId, languageId])
  return useLiveRead(database, load, STORY_WORD_TABLES, 50, `${storyId}:${languageId ?? ''}`)
}
