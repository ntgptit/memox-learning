import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { errorCode } from '@/shared/errors/error-code'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { newId } from '@/shared/lib/ids'
import { createLogger } from '@/shared/logging/logger'

import { readCommentDraft, writeCommentDraft } from '../data/comment-draft'
import { addComment, deleteComment, editComment, listComments, reportComment, toggleCommentLike } from '../data/story-comment-rpc'
import {
  COMMENT_MAX_LENGTH,
  commentFailureOf,
  nextCursorOf,
  replyRootOf,
  threadKey,
  withChanged,
  withDeleted,
  withLikeToggled,
  withOlder,
  withPosted,
  withReported,
  type CommentFailure,
  type CommentSort,
  type CommentTarget,
  type ReportReason,
  type StoryComment,
} from '../domain/story-comments'

const log = createLogger('story-comments')
const REMEMBERED_THREADS = 50

interface RememberedThread {
  comments: StoryComment[]
  hasMore: boolean
  totalCount: number
}

const rememberedThreads = new Map<string, RememberedThread>()

function rememberThread(key: string, thread: RememberedThread) {
  rememberedThreads.delete(key)
  rememberedThreads.set(key, thread)
  if (rememberedThreads.size <= REMEMBERED_THREADS) return
  const oldest = rememberedThreads.keys().next().value
  if (oldest !== undefined) rememberedThreads.delete(oldest)
}

export function forgetCommentThreads() {
  rememberedThreads.clear()
}

export function commentClient(): SupabaseClient {
  const client = getSupabaseClient()
  if (client === null) throw new Error('the server is not configured')
  return client
}

export type ThreadStatus = 'loading' | 'ready' | 'offline' | 'error'

export interface CommentThread {
  status: ThreadStatus
  comments: StoryComment[]
  totalCount: number
  hasMore: boolean
  loadingMore: boolean
  sort: CommentSort
  setSort: (sort: CommentSort) => void
  loadMore: () => void
  reload: () => void
  online: boolean
  text: string
  setText: (text: string) => void
  replyTo: StoryComment | null
  editing: StoryComment | null
  startReply: (comment: StoryComment) => void
  startEdit: (comment: StoryComment) => void
  cancelCompose: () => void
  canSend: boolean
  sending: boolean
  send: () => Promise<CommentFailure | null>
  sendReply: (targetComment: StoryComment, body: string) => Promise<CommentFailure | null>
  saveEdit: (comment: StoryComment, body: string) => Promise<CommentFailure | null>
  toggleLike: (comment: StoryComment) => Promise<CommentFailure | null>
  remove: (comment: StoryComment) => Promise<CommentFailure | null>
  report: (comment: StoryComment, reason: ReportReason, note: string | null) => Promise<CommentFailure | null>
}

function failureOf(error: unknown, online: boolean, what: string): CommentFailure {
  const failure = commentFailureOf(errorCode(error), online)
  if (failure === 'generic') log.error(`${what} failed`, { error: error instanceof Error ? error.message : String(error) })
  return failure
}

export function useCommentThread({ storyId, chapterId, paragraphId }: CommentTarget, userId: string, onChanged: () => void): CommentThread {
  const online = useOnlineStatus()
  const target = useMemo(() => ({ storyId, chapterId, paragraphId }), [storyId, chapterId, paragraphId])
  const thread = threadKey(target)
  const [sort, setSortState] = useState<CommentSort>('newest')
  const memoryKey = `${userId}:${thread}:${sort}`
  const initial = rememberedThreads.get(memoryKey)
  const [loaded, setLoaded] = useState<Exclude<ThreadStatus, 'offline'>>(initial === undefined ? 'loading' : 'ready')
  const [comments, setComments] = useState<StoryComment[]>(initial?.comments ?? [])
  const [totalCount, setTotalCount] = useState<number>(initial?.totalCount ?? 0)
  const [hasMore, setHasMore] = useState(initial?.hasMore ?? false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [round, setRound] = useState(0)
  const [draft, setDraft] = useState(() => readCommentDraft(userId, thread))
  const [replyTo, setReplyTo] = useState<StoryComment | null>(null)
  const [editing, setEditing] = useState<StoryComment | null>(null)
  const [editText, setEditText] = useState('')
  const [sending, setSending] = useState(false)

  const setSort = useCallback(
    (next: CommentSort) => {
      if (next === sort) return
      const cached = rememberedThreads.get(`${userId}:${thread}:${next}`)
      setSortState(next)
      if (cached !== undefined) {
        setComments(cached.comments)
        setTotalCount(cached.totalCount)
        setHasMore(cached.hasMore)
        setLoaded('ready')
      } else {
        setLoaded('loading')
      }
    },
    [sort, thread, userId],
  )

  useEffect(() => {
    if (!online) return
    let active = true
    const cached = rememberedThreads.get(memoryKey)
    Promise.resolve()
      .then(() => listComments(commentClient(), target, null, sort))
      .then((page) => {
        if (!active) return
        setComments(page.items)
        setTotalCount(page.totalCount)
        setHasMore(page.hasMore)
        setLoaded('ready')
      })
      .catch((error: unknown) => {
        if (!active) return
        failureOf(error, true, 'comment list')
        setLoaded((current) => (current === 'ready' && cached !== undefined ? 'ready' : 'error'))
      })
    return () => {
      active = false
    }
  }, [target, online, round, sort, memoryKey])

  useEffect(() => {
    if (loaded === 'ready') rememberThread(memoryKey, { comments, hasMore, totalCount })
  }, [loaded, memoryKey, comments, hasMore, totalCount])

  const loadMore = useCallback(() => {
    const cursor = nextCursorOf(comments)
    if (cursor === null || loadingMore) return
    setLoadingMore(true)
    Promise.resolve()
      .then(() => listComments(commentClient(), target, cursor, sort))
      .then((page) => {
        setComments((current) => withOlder(current, page.items))
        setTotalCount(page.totalCount)
        setHasMore(page.hasMore)
      })
      .catch((error: unknown) => void failureOf(error, online, 'comment page'))
      .finally(() => setLoadingMore(false))
  }, [comments, loadingMore, online, sort, target])

  const text = editing === null ? draft : editText
  const setText = useCallback(
    (next: string) => {
      if (editing !== null) {
        setEditText(next)
        return
      }
      setDraft(next)
      writeCommentDraft(userId, thread, next)
    },
    [editing, thread, userId],
  )

  const trimmed = text.trim()
  const canSend = online && !sending && trimmed.length > 0 && trimmed.length <= COMMENT_MAX_LENGTH

  const send = useCallback(async (): Promise<CommentFailure | null> => {
    if (!canSend) return null
    setSending(true)
    try {
      if (editing !== null) {
        const changed = await editComment(commentClient(), editing.id, trimmed)
        setComments((current) => withChanged(current, changed))
        setEditing(null)
        return null
      }
      const parentId = replyTo === null ? null : (replyRootOf(comments, replyTo.id)?.id ?? replyTo.id)
      const posted = await addComment(commentClient(), { ...target, id: newId(), parentId, body: trimmed })
      setComments((current) => withPosted(current, posted))
      setTotalCount((count) => count + 1)
      setDraft('')
      writeCommentDraft(userId, thread, '')
      setReplyTo(null)
      onChanged()
      return null
    } catch (error) {
      return failureOf(error, online, editing === null ? 'comment post' : 'comment edit')
    } finally {
      setSending(false)
    }
  }, [canSend, comments, editing, onChanged, online, replyTo, target, thread, trimmed, userId])

  const sendReply = useCallback(
    async (targetComment: StoryComment, body: string): Promise<CommentFailure | null> => {
      const clean = body.trim()
      if (!online) return 'offline'
      if (clean.length === 0 || clean.length > COMMENT_MAX_LENGTH) return null
      try {
        const parentId = replyRootOf(comments, targetComment.id)?.id ?? targetComment.id
        const posted = await addComment(commentClient(), { ...target, id: newId(), parentId, body: clean })
        setComments((current) => withPosted(current, posted))
        setTotalCount((count) => count + 1)
        onChanged()
        return null
      } catch (error) {
        return failureOf(error, online, 'comment reply')
      }
    },
    [comments, onChanged, online, target],
  )

  const saveEdit = useCallback(
    async (comment: StoryComment, body: string): Promise<CommentFailure | null> => {
      const clean = body.trim()
      if (!online) return 'offline'
      if (clean.length === 0 || clean.length > COMMENT_MAX_LENGTH) return null
      try {
        const changed = await editComment(commentClient(), comment.id, clean)
        setComments((current) => withChanged(current, changed))
        return null
      } catch (error) {
        return failureOf(error, online, 'comment edit')
      }
    },
    [online],
  )

  const toggleLike = useCallback(
    async (comment: StoryComment): Promise<CommentFailure | null> => {
      if (!online) return 'offline'
      setComments((current) => withLikeToggled(current, comment.id))
      try {
        const result = await toggleCommentLike(commentClient(), comment.id)
        setComments((current) => withLikeToggled(current, comment.id, result))
        return null
      } catch (error) {
        setComments((current) => withLikeToggled(current, comment.id, { likeCount: comment.likeCount, isLiked: comment.isLiked }))
        return failureOf(error, online, 'comment like')
      }
    },
    [online],
  )

  const remove = useCallback(
    async (comment: StoryComment): Promise<CommentFailure | null> => {
      try {
        await deleteComment(commentClient(), comment.id)
        setComments((current) => withDeleted(current, comment.id))
        setTotalCount((count) => Math.max(0, count - 1))
        onChanged()
        return null
      } catch (error) {
        return failureOf(error, online, 'comment delete')
      }
    },
    [onChanged, online],
  )

  const report = useCallback(
    async (comment: StoryComment, reason: ReportReason, note: string | null): Promise<CommentFailure | null> => {
      try {
        await reportComment(commentClient(), comment.id, reason, note)
        setComments((current) => withReported(current, comment.id))
        return null
      } catch (error) {
        const failure = failureOf(error, online, 'comment report')
        if (failure === 'alreadyReported') setComments((current) => withReported(current, comment.id))
        return failure
      }
    },
    [online],
  )

  return {
    status: !online && loaded !== 'ready' ? 'offline' : loaded,
    comments,
    totalCount,
    hasMore,
    loadingMore,
    sort,
    setSort,
    loadMore,
    reload: useCallback(() => {
      setLoaded('loading')
      setRound((value) => value + 1)
    }, []),
    online,
    text,
    setText,
    replyTo,
    editing,
    startReply: useCallback((comment: StoryComment) => {
      setEditing(null)
      setReplyTo(comment)
    }, []),
    startEdit: useCallback((comment: StoryComment) => {
      setReplyTo(null)
      setEditing(comment)
      setEditText(comment.body ?? '')
    }, []),
    cancelCompose: useCallback(() => {
      setReplyTo(null)
      setEditing(null)
    }, []),
    canSend,
    sending,
    send,
    sendReply,
    saveEdit,
    toggleLike,
    remove,
    report,
  }
}
