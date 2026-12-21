import { useCallback, useEffect, useState } from 'react'

import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { createLogger } from '@/shared/logging/logger'

import { countChapterComments } from '../data/story-comment-rpc'
import { commentClient } from './use-comment-thread'

const log = createLogger('story-comment-counts')

export interface CommentCounts {
  counts: Readonly<Record<string, number>> | null
  refresh: () => void
}

export function useCommentCounts(chapterId: string): CommentCounts {
  const online = useOnlineStatus()
  const [counts, setCounts] = useState<Record<string, number> | null>(null)
  const [round, setRound] = useState(0)

  useEffect(() => {
    if (!online) return
    let active = true
    Promise.resolve()
      .then(() => countChapterComments(commentClient(), chapterId))
      .then((next) => {
        if (active) setCounts(next)
      })
      .catch((error: unknown) => {
        log.warn('comment counts not read', { error: error instanceof Error ? error.message : String(error) })
      })
    return () => {
      active = false
    }
  }, [chapterId, online, round])

  const refresh = useCallback(() => setRound((value) => value + 1), [])
  return { counts, refresh }
}
