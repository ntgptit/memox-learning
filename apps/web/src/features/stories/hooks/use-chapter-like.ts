import { useCallback, useState } from 'react'

import { useAuth } from '@/features/auth'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { CHAPTER_LIKE_TABLES, isChapterLiked, setChapterLiked } from '../data/chapter-likes'

const log = createLogger('story-chapter-like')

export interface ChapterLike {
  isLiked: boolean | null
  busy: boolean
  toggle: () => void
}

export function useChapterLike(storyId: string, chapterId: string): ChapterLike {
  const t = useT()
  const toast = useToast()
  const database = useLocalDatabase()
  const { state: auth } = useAuth()
  const userId = auth.status === 'signedIn' ? auth.session.user.id : null
  const load = useCallback((db: Parameters<typeof isChapterLiked>[0]) => isChapterLiked(db, chapterId), [chapterId])
  const read = useLiveRead(database, load, CHAPTER_LIKE_TABLES, 50, chapterId)
  const [busy, setBusy] = useState(false)
  const isLiked = read.status === 'ready' ? read.data : null

  const toggle = useCallback(() => {
    if (database === null || userId === null || isLiked === null) return
    setBusy(true)
    setChapterLiked(database, userId, { storyId, chapterId }, !isLiked)
      .catch((error: unknown) => {
        log.error('chapter like not saved', { error: error instanceof Error ? error.message : String(error) })
        toast.add({ title: t('story.like.failed'), type: 'error', priority: 'high' })
      })
      .finally(() => setBusy(false))
  }, [chapterId, database, isLiked, storyId, t, toast, userId])

  return { isLiked, busy, toggle }
}
