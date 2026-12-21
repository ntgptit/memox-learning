import { useState } from 'react'

import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'

import { writerName, type ReportedComment } from '../domain/story-moderation'
import { useCommentModeration } from '../hooks/use-comment-moderation'
import { CommentModerationView } from '../ui/comment-moderation-view'
import { BanCommenterDialog, DeleteCommentDialog, HideCommentDialog } from '../ui/moderation-dialogs'

type Asking = { kind: 'hide' | 'delete' | 'ban'; item: ReportedComment } | null

export function AdminCommentModerationScreen() {
  const t = useT()
  const moderation = useCommentModeration()
  const online = useOnlineStatus()
  const [asking, setAsking] = useState<Asking>(null)
  const close = () => setAsking(null)
  const settle = (done: Promise<boolean>) => void done.then((ok) => ok && close())
  const authorId = asking?.item.authorId ?? null
  return (
    <>
      <CommentModerationView
        status={moderation.status === 'error' ? (online ? 'error' : 'offline') : moderation.status}
        items={moderation.items}
        busy={moderation.busy}
        onReload={moderation.reload}
        onKeep={(item) => void moderation.decide(item, 'keep', null)}
        onHide={(item) => setAsking({ kind: 'hide', item })}
        onDelete={(item) => setAsking({ kind: 'delete', item })}
        onBan={(item) => setAsking({ kind: 'ban', item })}
        onUnban={(item) => item.authorId !== null && void moderation.ban(item.authorId, null, null)}
      />
      {asking?.kind === 'hide' ? <HideCommentDialog pending={moderation.busy} onClose={close} onSubmit={(reason) => settle(moderation.decide(asking.item, 'hide', reason))} /> : null}
      {asking?.kind === 'delete' ? <DeleteCommentDialog pending={moderation.busy} onClose={close} onConfirm={() => settle(moderation.decide(asking.item, 'delete', null))} /> : null}
      {asking?.kind === 'ban' && authorId !== null ? (
        <BanCommenterDialog
          name={writerName(asking.item, { deleted: t('story.comments.deletedUser'), unnamed: t('story.comments.reader') })}
          pending={moderation.busy}
          onClose={close}
          onSubmit={(duration, reason) => settle(moderation.ban(authorId, duration, reason))}
        />
      ) : null}
    </>
  )
}
