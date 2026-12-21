import { useState } from 'react'
import { useIntl } from 'react-intl'

import { useAuth } from '@/features/auth'
import { relativeTimeParts } from '@/features/notifications'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import type { CommentFailure, StoryComment } from '../domain/story-comments'
import { useCommentThread } from '../hooks/use-comment-thread'
import { DeleteCommentDialog, ReportCommentDialog } from '../ui/comment-dialogs'
import { CommentsPanel } from '../ui/comments-panel'

const FAILURE_MESSAGE: Readonly<Record<CommentFailure, MessageId>> = {
  banned: 'story.comments.error.banned',
  rateLimited: 'story.comments.error.rateLimited',
  alreadyReported: 'story.comments.error.alreadyReported',
  gone: 'story.comments.error.gone',
  offline: 'story.comments.error.offline',
  generic: 'story.comments.error.generic',
}

export interface StoryCommentsProps {
  storyId: string
  chapterId: string
  paragraphId: string | null
  quote: string | null
  composerFirst: boolean
  lang: string
  onChanged: () => void
}

export function StoryComments({ storyId, chapterId, paragraphId, quote, composerFirst, lang, onChanged }: StoryCommentsProps) {
  const t = useT()
  const intl = useIntl()
  const toast = useToast()
  const { state } = useAuth()
  const userId = state.status === 'signedIn' ? state.session.user.id : ''
  const thread = useCommentThread({ storyId, chapterId, paragraphId }, userId, onChanged)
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
  const replyName = thread.replyTo === null ? null : thread.replyTo.isAuthorDeleted ? t('story.comments.deletedUser') : (thread.replyTo.authorName ?? t('story.comments.reader'))

  return (
    <>
      <CommentsPanel
        quote={quote}
        composerFirst={composerFirst}
        lang={lang}
        status={thread.status}
        comments={thread.comments}
        hasMore={thread.hasMore}
        loadingMore={thread.loadingMore}
        onMore={thread.loadMore}
        onRetry={thread.reload}
        text={thread.text}
        onTextChange={thread.setText}
        replyToName={replyName}
        editing={thread.editing !== null}
        onCancelCompose={thread.cancelCompose}
        canSend={thread.canSend}
        sending={thread.sending}
        onSend={() => void thread.send().then(fail)}
        online={thread.online}
        timeOf={timeOf}
        onReply={thread.startReply}
        onEdit={thread.startEdit}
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
