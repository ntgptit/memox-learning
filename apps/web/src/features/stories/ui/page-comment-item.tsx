import { CornerDownRightIcon, EllipsisIcon, SendIcon, ThumbsUpIcon } from 'lucide-react'
import { useState, type KeyboardEvent } from 'react'

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'

import { canReport, COMMENT_MAX_LENGTH, isActionable, type StoryComment } from '../domain/story-comments'

export interface PageCommentActions {
  timeOf: (comment: StoryComment) => string
  avatarUrlOf: (assetId: string | null) => string | null
  viewerInitial: string
  online: boolean
  onToggleLike: (comment: StoryComment) => void
  onSendReply: (target: StoryComment, body: string) => Promise<boolean>
  onSaveEdit: (comment: StoryComment, body: string) => Promise<boolean>
  onDelete: (comment: StoryComment) => void
  onReport: (comment: StoryComment) => void
}

function submitOnShortcut(event: KeyboardEvent<HTMLTextAreaElement>, canSubmit: boolean, submit: () => void) {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && canSubmit) {
    event.preventDefault()
    submit()
  }
}

function CommentBubble({
  comment,
  actions,
  reply,
  onReplyClick,
}: {
  comment: StoryComment
  actions: PageCommentActions
  reply: boolean
  onReplyClick: (target: StoryComment) => void
}) {
  const t = useT()
  const [editing, setEditing] = useState(false)
  const [editText, setEditText] = useState('')
  const [saving, setSaving] = useState(false)

  const deleted = comment.status === 'deleted'
  const name = comment.isAuthorDeleted ? t('story.comments.deletedUser') : (comment.authorName ?? t('story.comments.reader'))
  const avatarUrl = deleted ? null : actions.avatarUrlOf(comment.authorAvatarAssetId)
  const menu = isActionable(comment) && (comment.isOwn || canReport(comment))
  const canSaveEdit = actions.online && !saving && editText.trim().length > 0 && editText.trim().length <= COMMENT_MAX_LENGTH

  const commitEdit = () => {
    if (!canSaveEdit) return
    setSaving(true)
    void actions
      .onSaveEdit(comment, editText)
      .then((ok) => {
        if (ok) setEditing(false)
      })
      .finally(() => setSaving(false))
  }

  return (
    <div className="flex items-start gap-2.5">
      <Avatar size={reply ? 'sm' : 'default'} aria-hidden="true" className="mt-0.5 shrink-0">
        {avatarUrl === null ? null : <AvatarImage src={avatarUrl} alt="" />}
        <AvatarFallback>{deleted ? '' : name.slice(0, 1).toLocaleUpperCase()}</AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {deleted ? (
          <div className="w-fit max-w-full rounded-2xl bg-muted px-3.5 py-2">
            <p className="text-muted-foreground type-body">{t('story.comments.deletedComment')}</p>
          </div>
        ) : editing ? (
          <div className="flex flex-col gap-2">
            <InputGroup>
              <InputGroupTextarea
                rows={1}
                aria-label={t('story.comments.editing')}
                value={editText}
                maxLength={COMMENT_MAX_LENGTH}
                className="max-h-40 min-h-12 overflow-y-auto py-3"
                onChange={(event) => setEditText(event.target.value)}
                onKeyDown={(event) => submitOnShortcut(event, canSaveEdit, commitEdit)}
              />
              <InputGroupAddon align="block-end" className="py-2">
                <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
                  {t('story.comments.cancel')}
                </Button>
                <InputGroupButton size="sm" className="ml-auto" disabled={!canSaveEdit} onClick={commitEdit}>
                  {saving ? <Spinner data-icon="inline-start" /> : null}
                  {t('story.comments.save')}
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </div>
        ) : (
          <>
            <div className="flex min-w-0 items-start gap-1">
              <div className="relative min-w-0 w-fit max-w-full rounded-2xl bg-muted px-3.5 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p data-free-name="" className="min-w-0 truncate type-item text-foreground">
                    {name}
                  </p>
                  {comment.status === 'auto_hidden' ? <Badge variant="outline">{t('story.comments.underReview')}</Badge> : null}
                  {comment.status === 'hidden' ? <Badge variant="destructive">{t('story.comments.hiddenByAdmin')}</Badge> : null}
                </div>
                <p className="mt-0.5 break-keep text-pretty whitespace-pre-wrap text-foreground type-body">{comment.body}</p>
                {comment.status === 'hidden' && comment.hiddenReason !== null ? (
                  <p className="mt-1 text-muted-foreground type-meta">{t('story.comments.hiddenReason', { reason: comment.hiddenReason })}</p>
                ) : null}
              </div>
              {menu ? (
                <DropdownMenu>
                  <DropdownMenuTrigger render={<Button variant="quiet" size="icon-sm" aria-label={t('story.comments.actions', { name })} className="shrink-0" />}>
                    <EllipsisIcon aria-hidden="true" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuGroup>
                      {comment.isOwn ? (
                        <>
                          <DropdownMenuItem
                            disabled={!actions.online}
                            onClick={() => {
                              setEditText(comment.body ?? '')
                              setEditing(true)
                            }}
                          >
                            {t('story.comments.edit')}
                          </DropdownMenuItem>
                          <DropdownMenuItem variant="destructive" disabled={!actions.online} onClick={() => actions.onDelete(comment)}>
                            {t('story.comments.delete')}
                          </DropdownMenuItem>
                        </>
                      ) : (
                        <DropdownMenuItem disabled={!actions.online} onClick={() => actions.onReport(comment)}>
                          {t('story.comments.report')}
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuGroup>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 pl-1">
              {comment.status === 'visible' ? (
                <span className="inline-flex shrink-0 items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-pressed={comment.isLiked}
                    disabled={!actions.online}
                    onClick={() => actions.onToggleLike(comment)}
                    className={cn('px-2', comment.isLiked ? 'text-link' : 'text-muted-foreground')}
                  >
                    <ThumbsUpIcon data-icon="inline-start" aria-hidden="true" className={cn(comment.isLiked && 'fill-current')} />
                    {t('story.comments.like')}
                  </Button>
                  {actions.online ? (
                    <Button variant="ghost" size="sm" onClick={() => onReplyClick(comment)} className="px-2 text-muted-foreground">
                      {t('story.comments.reply')}
                    </Button>
                  ) : null}
                </span>
              ) : null}
              <span className="whitespace-nowrap text-muted-foreground type-meta">{actions.timeOf(comment)}</span>
              {comment.isEdited ? <span className="whitespace-nowrap text-muted-foreground type-meta">{t('story.comments.edited')}</span> : null}
              {comment.likeCount > 0 ? (
                <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-muted-foreground type-meta">
                  <ThumbsUpIcon aria-hidden="true" className="size-3 text-link" />
                  <span aria-hidden="true">{comment.likeCount}</span>
                  <span className="sr-only type-meta">{t('story.comments.likeCount', { count: comment.likeCount })}</span>
                </span>
              ) : null}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export function PageCommentItem({ comment, actions }: { comment: StoryComment; actions: PageCommentActions }) {
  const t = useT()
  const [expanded, setExpanded] = useState(false)
  const [replyTarget, setReplyTarget] = useState<StoryComment | null>(null)
  const [replyText, setReplyText] = useState('')
  const [sendingReply, setSendingReply] = useState(false)

  const replyName =
    replyTarget === null
      ? ''
      : replyTarget.isAuthorDeleted
        ? t('story.comments.deletedUser')
        : (replyTarget.authorName ?? t('story.comments.reader'))
  const canSendReply = actions.online && !sendingReply && replyText.trim().length > 0 && replyText.trim().length <= COMMENT_MAX_LENGTH

  const openReply = (target: StoryComment) => {
    setExpanded(true)
    setReplyTarget(target)
  }

  const submitReply = () => {
    if (replyTarget === null || !canSendReply) return
    setSendingReply(true)
    void actions
      .onSendReply(replyTarget, replyText)
      .then((ok) => {
        if (!ok) return
        setReplyText('')
        setReplyTarget(null)
        setExpanded(true)
      })
      .finally(() => setSendingReply(false))
  }

  return (
    <li className="flex flex-col gap-2">
      <CommentBubble comment={comment} actions={actions} reply={false} onReplyClick={openReply} />
      {comment.replies.length > 0 || replyTarget !== null ? (
        <div className="ml-5 flex flex-col gap-2.5 border-l-2 border-border pl-4">
          {comment.replies.length > 0 ? (
            <>
              <Button variant="link" size="sm" onClick={() => setExpanded((open) => !open)} className="self-start px-0">
                <CornerDownRightIcon data-icon="inline-start" aria-hidden="true" />
                {expanded ? t('story.comments.hideReplies') : t('story.comments.showReplies', { count: comment.replies.length })}
              </Button>
              {expanded ? (
                <ul aria-label={t('story.comments.replies')} className="flex flex-col gap-2.5">
                  {comment.replies.map((child) => (
                    <li key={child.id}>
                      <CommentBubble comment={child} actions={actions} reply onReplyClick={openReply} />
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : null}
          {replyTarget === null ? null : (
            <div className="flex items-start gap-2 pt-1">
              <Avatar size="sm" aria-hidden="true" className="mt-3 shrink-0">
                <AvatarFallback>{actions.viewerInitial}</AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-muted-foreground type-meta">{t('story.comments.replyingTo', { name: replyName })}</p>
                  <Button variant="ghost" size="sm" onClick={() => setReplyTarget(null)}>
                    {t('story.comments.cancel')}
                  </Button>
                </div>
                <InputGroup className="items-end">
                  <InputGroupTextarea
                    rows={1}
                    aria-label={t('story.comments.replyingTo', { name: replyName })}
                    value={replyText}
                    maxLength={COMMENT_MAX_LENGTH}
                    placeholder={t('story.comments.replyPlaceholder', { name: replyName })}
                    className="max-h-40 min-h-12 overflow-y-auto py-3"
                    onChange={(event) => setReplyText(event.target.value)}
                    onKeyDown={(event) => submitOnShortcut(event, canSendReply, submitReply)}
                  />
                  <InputGroupAddon align="inline-end" className="py-1 pr-1">
                    <InputGroupButton size="icon-sm" aria-label={t('story.comments.send')} disabled={!canSendReply} onClick={submitReply}>
                      {sendingReply ? <Spinner /> : <SendIcon aria-hidden="true" />}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </li>
  )
}
