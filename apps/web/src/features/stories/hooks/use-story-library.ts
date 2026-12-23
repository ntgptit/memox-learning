import { useCallback, useMemo } from 'react'

import { useAuth } from '@/features/auth'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { createLogger } from '@/shared/logging/logger'

import { resetChapterInBackup } from '../data/reading-position-backup'
import { addToLibrary, removeFromLibrary, resetChapterProgress, savePosition } from '../data/story-repository'
import type { ReadingPosition } from '../domain/reading-position'

const log = createLogger('story-library')

export interface StoryLibraryActions {
  ready: boolean
  add: (storyId: string) => Promise<void>
  remove: (storyId: string) => Promise<void>
  savePosition: (storyId: string, position: ReadingPosition) => Promise<void>
  resetChapter: (storyId: string, chapterId: string) => Promise<void>
}

export function useStoryLibrary(): StoryLibraryActions {
  const database = useLocalDatabase()
  const { state } = useAuth()
  const userId = state.status === 'signedIn' ? state.session.user.id : null

  const run = useCallback(
    async (what: string, write: (db: NonNullable<typeof database>, user: string) => Promise<void>) => {
      if (database === null || userId === null) return
      try {
        await write(database, userId)
      } catch (error) {
        log.error(`${what} failed`, { error: error instanceof Error ? error.message : String(error) })
        throw error
      }
    },
    [database, userId],
  )

  return useMemo(
    () => ({
      ready: database !== null && userId !== null,
      add: (storyId: string) => run('add to library', (db, user) => addToLibrary(db, user, storyId)),
      remove: (storyId: string) => run('remove from library', (db) => removeFromLibrary(db, storyId)),
      savePosition: (storyId: string, position: ReadingPosition) => run('save reading position', (db, user) => savePosition(db, user, storyId, position)),
      resetChapter: (storyId: string, chapterId: string) =>
        run('reset chapter progress', async (db, user) => {
          const at = new Date().toISOString()
          await db.writeTransaction((transaction) => resetChapterProgress(transaction, storyId, chapterId, at))
          resetChapterInBackup(user, storyId, chapterId, at)
        }),
    }),
    [database, userId, run],
  )
}
