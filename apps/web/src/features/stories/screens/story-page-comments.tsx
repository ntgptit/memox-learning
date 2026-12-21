import { useMemo, useState } from 'react'
import { useIntl } from 'react-intl'

import { useAuth } from '@/features/auth'
import { usePublishedMediaUrls } from '@/features/media'
import { relativeTimeParts } from '@/features/notifications'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import type { CommentFailure, StoryComment } from '../domain/story-comments'
import { useCommentThread } from '../hooks/use-comment-thread'
import { DeleteCommentDialog, ReportCommentDialog } from '../ui/comment-dialogs'
import { PageCommentsSection } from '../ui/page-comments-section'

const FAILURE_MESSAGE: Readonly<Record<CommentFailure, MessageId>> = {
  banned: 'story.comments.error.banned',
  rateLimited: 'story.comments.error.rateLimited',
  alreadyReported: 'story.comments.error.alreadyReported',
  gone: 'story.comments.error.gone',
  offline: 'story.comments.error.offline',
  generic: 'story.comments.error.generic',
}

export interface StoryPageCommentsProps {
  sectionId?: string
  storyId: string
  chapterId: string | null
  title: string
  onChanged?: () => void
}

const NOOP = () => undefined

export function StoryPageComments({ sectionId, storyId, chapterId, title, onChanged = NOOP }: StoryPageCommentsProps) {
  const t = useT()
  const intl = useIntl()
  const toast = useToast()
  const { state } = useAuth()
  const userId = state.status === 'signedIn' ? state.session.user.id : ''
  const rawName = state.status === 'signedIn' ? ((state.session.user.user_metadata?.display_name as string | undefined) ?? state.session.user.email ?? '') : ''
  const viewerInitial = (rawName.trim().slice(0, 1) || t('story.comments.reader').slice(0, 1)).toLocaleUpperCase()

  const thread = useCommentThread({ storyId, chapterId, paragraphId: null }, userId, onChanged)
  const avatarIds = useMemo(() => {
    const ids = new Set<string>()
    for (const root of thread.comments) {
      if (root.authorAvatarAssetId !== null) ids.add(root.authorAvatarAssetId)
      for (const reply of root.replies) {
        if (reply.authorAvatarAssetId !== null) ids.add(reply.authorAvatarAssetId)
      }
    }
    return [...ids]
  }, [thread.comments])
  const avatarUrls = usePublishedMediaUrls(avatarIds)

  const [now] = useState(() => new Date())
  const [reporting, setReporting] = useState<StoryComment | null>(null)
  const [deleting, setDeleting] = useState<StoryComment | null>(null)
  const [busy, setBusy] = useState(false)

  const fail = (failure: CommentFailure | null) => {
    if (failure !== null) toast.add({ title: t(FAILURE_MESSAGE[failure]), type: 'error', priority: 'high' })
    return failure === null
  }
  const timeOf = (comment: StoryComment) => {
    const { value, unit } = relativeTimeParts(new Date(comment.createdAt), now)
    return intl.formatRelativeTime(value, unit, { numeric: 'auto' })
  }

  return (
    <>
      <PageCommentsSection
        sectionId={sectionId}
        title={title}
        status={thread.status}
        comments={thread.comments}
        totalCount={thread.totalCount}
        sort={thread.sort}
        onSortChange={thread.setSort}
        hasMore={thread.hasMore}
        loadingMore={thread.loadingMore}
        onMore={thread.loadMore}
        onRetry={thread.reload}
        text={thread.text}
        onTextChange={thread.setText}
        canSend={thread.canSend}
        sending={thread.sending}
        onSend={() => void thread.send().then(fail)}
        online={thread.online}
        viewerInitial={viewerInitial}
        avatarUrlOf={(assetId) => (assetId === null ? null : (avatarUrls[assetId] ?? null))}
        timeOf={timeOf}
        onToggleLike={(comment) => void thread.toggleLike(comment).then(fail)}
        onSendReply={(target, body) => thread.sendReply(target, body).then(fail)}
        onSaveEdit={(comment, body) => thread.saveEdit(comment, body).then(fail)}
        onDelete={setDeleting}
        onReport={setReporting}
      />
      <ReportCommentDialog
        open={reporting !== null}
        busy={busy}
        onClose={() => setReporting(null)}
        onSend={(reason, note) => {
          if (reporting === null) return
          setBusy(true)
          void thread
            .report(reporting, reason, note)
            .then((failure) => {
              if (fail(failure)) toast.add({ title: t('story.comments.reported'), type: 'success' })
              setReporting(null)
            })
            .finally(() => setBusy(false))
        }}
      />
      <DeleteCommentDialog
        open={deleting !== null}
        busy={busy}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting === null) return
          setBusy(true)
          void thread
            .remove(deleting)
            .then((failure) => {
              if (fail(failure)) setDeleting(null)
            })
            .finally(() => setBusy(false))
        }}
      />
    </>
  )
}
