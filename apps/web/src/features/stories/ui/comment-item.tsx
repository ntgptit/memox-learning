import { EllipsisIcon } from 'lucide-react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'

import { canReport, isActionable, type StoryComment } from '../domain/story-comments'

export interface CommentActions {
  timeOf: (comment: StoryComment) => string
  online: boolean
  onReply: (comment: StoryComment) => void
  onEdit: (comment: StoryComment) => void
  onDelete: (comment: StoryComment) => void
  onReport: (comment: StoryComment) => void
}

function useAuthor() {
  const t = useT()
  return (comment: StoryComment) => (comment.isAuthorDeleted ? t('story.comments.deletedUser') : (comment.authorName ?? t('story.comments.reader')))
}

export function CommentItem({ comment, actions, reply = false, part }: { comment: StoryComment; actions: CommentActions; reply?: boolean; part?: string }) {
  const t = useT()
  const authorOf = useAuthor()
  const deleted = comment.status === 'deleted'
  const name = authorOf(comment)
  const menu = isActionable(comment) && (comment.isOwn || canReport(comment))
  return (
    <li className={cn('flex flex-col', !reply && 'border-b border-border')}>
      <div data-part={part} className={cn('flex gap-3 py-3.5', reply && 'pl-11')}>
        <Avatar aria-hidden="true">
          <AvatarFallback>{deleted ? '' : name.slice(0, 1).toLocaleUpperCase()}</AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-1 flex-col">
          {deleted ? (
            <p className="text-muted-foreground type-body">{t('story.comments.deletedComment')}</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <p className="type-item text-foreground">{name}</p>
                {comment.status === 'auto_hidden' ? <Badge variant="outline">{t('story.comments.underReview')}</Badge> : null}
                {comment.status === 'hidden' ? <Badge variant="destructive">{t('story.comments.hiddenByAdmin')}</Badge> : null}
              </div>
              <p className="mt-0.5 break-words whitespace-pre-wrap text-foreground type-body">{comment.body}</p>
              {comment.status === 'hidden' && comment.hiddenReason !== null ? (
                <p className="text-muted-foreground type-meta">{t('story.comments.hiddenReason', { reason: comment.hiddenReason })}</p>
              ) : null}
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
                {comment.status === 'visible' && actions.online ? (
                  <Button variant="link" size="sm" className="px-0" onClick={() => actions.onReply(comment)}>
                    {t('story.comments.reply')}
                  </Button>
                ) : null}
                <span className="text-muted-foreground type-meta">{actions.timeOf(comment)}</span>
                {comment.isEdited ? <span className="text-muted-foreground type-meta">{t('story.comments.edited')}</span> : null}
              </div>
            </>
          )}
        </div>
        {menu ? (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="quiet" size="icon-sm" aria-label={t('story.comments.actions', { name })} />}>
              <EllipsisIcon aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuGroup>
                {comment.isOwn ? (
                  <>
                    <DropdownMenuItem disabled={!actions.online} onClick={() => actions.onEdit(comment)}>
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
      {comment.replies.length === 0 ? null : (
        <ul aria-label={t('story.comments.replies')} className="flex flex-col">
          {comment.replies.map((child) => (
            <CommentItem key={child.id} comment={child} actions={actions} reply />
          ))}
        </ul>
      )}
    </li>
  )
}
