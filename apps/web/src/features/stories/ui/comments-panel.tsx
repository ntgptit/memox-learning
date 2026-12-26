import { SendIcon } from 'lucide-react'
import { useId } from 'react'

import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyHeader } from '@/components/ui/empty'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from '@/components/ui/input-group'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'

import { COMMENT_MAX_LENGTH, type StoryComment } from '../domain/story-comments'

import { CommentItem, type CommentActions } from './comment-item'

export interface CommentsPanelProps extends CommentActions {
  quote: string | null
  composerFirst: boolean
  lang: string
  status: 'loading' | 'ready' | 'offline' | 'error'
  comments: readonly StoryComment[]
  hasMore: boolean
  loadingMore: boolean
  onMore: () => void
  onRetry: () => void
  text: string
  onTextChange: (text: string) => void
  replyToName: string | null
  editing: boolean
  onCancelCompose: () => void
  canSend: boolean
  sending: boolean
  onSend: () => void
}

const QUIET_EMPTY = 'items-start gap-3 py-4 text-left md:p-0 md:py-4'
const QUIET_EMPTY_HEADER = 'items-start gap-1'
const QUIET_EMPTY_TITLE = 'type-item text-foreground'
const QUIET_EMPTY_BODY = 'type-meta text-muted-foreground'

function ThreadBody(props: CommentsPanelProps) {
  const t = useT()
  if (props.status === 'loading') {
    return (
      <div role="status" aria-busy="true" aria-label={t('common.loading')} className="appear-late flex flex-col gap-3 py-4">
        <Skeleton className="h-14" />
        <Skeleton className="h-14" />
      </div>
    )
  }
  if (props.status === 'offline' || props.status === 'error') {
    const offline = props.status === 'offline'
    return (
      <Empty className={QUIET_EMPTY}>
        <EmptyHeader className={QUIET_EMPTY_HEADER}>
          <p className={QUIET_EMPTY_TITLE}>{t(offline ? 'story.comments.offlineTitle' : 'story.comments.errorTitle')}</p>
          {offline ? <p className={QUIET_EMPTY_BODY}>{t('story.comments.offlineBody')}</p> : null}
        </EmptyHeader>
        {offline ? null : (
          <EmptyContent className="items-start">
            <Button variant="outline" onClick={props.onRetry}>
              {t('common.retry')}
            </Button>
          </EmptyContent>
        )}
      </Empty>
    )
  }
  if (props.comments.length === 0) {
    return (
      <Empty className={QUIET_EMPTY}>
        <EmptyHeader className={QUIET_EMPTY_HEADER}>
          <p className={QUIET_EMPTY_TITLE}>{t('story.comments.emptyTitle')}</p>
          <p className={QUIET_EMPTY_BODY}>{t('story.comments.emptyBody')}</p>
        </EmptyHeader>
      </Empty>
    )
  }
  return (
    <>
      <ul aria-label={t('story.comments.list')} className="flex flex-col">
        {props.comments.map((comment, index) => (
          <CommentItem key={comment.id} part={`rlay/cpanel/cm${index === 0 ? '' : `-${index + 1}`}`} comment={comment} actions={props} />
        ))}
      </ul>
      {props.hasMore ? (
        <Button variant="link" size="sm" className="mt-2 self-start px-0" disabled={props.loadingMore} onClick={props.onMore}>
          {props.loadingMore ? <Spinner data-icon="inline-start" /> : null}
          {t('story.comments.more')}
        </Button>
      ) : null}
    </>
  )
}

function CommentComposer(props: CommentsPanelProps) {
  const t = useT()
  const composerId = useId()
  const composeNote = props.editing ? t('story.comments.editing') : props.replyToName === null ? null : t('story.comments.replyingTo', { name: props.replyToName })
  return (
    <div className={cn('flex flex-col gap-2', props.composerFirst ? 'pb-2' : 'pt-2')}>
      {composeNote === null ? null : (
        <div className="flex items-center justify-between gap-2">
          <p className="text-muted-foreground type-meta">{composeNote}</p>
          <Button variant="ghost" size="sm" onClick={props.onCancelCompose}>
            {t('story.comments.cancel')}
          </Button>
        </div>
      )}
      <Label htmlFor={composerId} className="sr-only">
        {t('story.comments.composer')}
      </Label>
      <InputGroup data-part="rlay/cpanel/field" className="items-end">
        <InputGroupTextarea
          id={composerId}
          rows={1}
          value={props.text}
          maxLength={COMMENT_MAX_LENGTH}
          placeholder={t('story.comments.placeholder')}
          className="max-h-40 min-h-12 overflow-y-auto py-3"
          onChange={(event) => props.onTextChange(event.target.value)}
        />
        <InputGroupAddon align="inline-end" className="py-1 pr-1">
          <InputGroupButton size="icon-sm" aria-label={t(props.editing ? 'story.comments.save' : 'story.comments.send')} disabled={!props.canSend} onClick={props.onSend}>
            {props.sending ? <Spinner /> : <SendIcon aria-hidden="true" />}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      <p className="text-muted-foreground type-meta">
        {props.online ? t('story.comments.limit', { max: COMMENT_MAX_LENGTH }) : t('story.comments.offlineDraft')}
      </p>
    </div>
  )
}

export function CommentsPanel(props: CommentsPanelProps) {
  return (
    <div data-slot="comments-panel" className="flex flex-col gap-3 pt-3">
      {props.quote === null ? null : (
        <blockquote lang={props.lang === '' ? undefined : props.lang} className="line-clamp-3 border-l-2 border-border pl-3 text-muted-foreground type-meta">
          {props.quote}
        </blockquote>
      )}
      {props.composerFirst ? <CommentComposer {...props} /> : null}
      <ThreadBody {...props} />
      {props.composerFirst ? null : <CommentComposer {...props} />}
    </div>
  )
}
