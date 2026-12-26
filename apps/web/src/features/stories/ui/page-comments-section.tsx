import { MessageSquareIcon, SendIcon } from 'lucide-react'
import { useId, type KeyboardEvent } from 'react'

import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyHeader } from '@/components/ui/empty'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupTextarea } from '@/components/ui/input-group'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'

import { COMMENT_MAX_LENGTH, type CommentSort, type StoryComment } from '../domain/story-comments'

import { PageCommentItem, type PageCommentActions } from './page-comment-item'

export interface PageCommentsSectionProps extends PageCommentActions {
  sectionId?: string
  title: string
  status: 'loading' | 'ready' | 'offline' | 'error'
  comments: readonly StoryComment[]
  totalCount: number
  sort: CommentSort
  onSortChange: (sort: CommentSort) => void
  hasMore: boolean
  loadingMore: boolean
  onMore: () => void
  onRetry: () => void
  text: string
  onTextChange: (text: string) => void
  canSend: boolean
  sending: boolean
  onSend: () => void
}

const QUIET_EMPTY = 'items-start gap-2.5 py-4 text-left md:p-0 md:py-4'
const QUIET_EMPTY_HEADER = 'items-start gap-1'

function ThreadContent(props: PageCommentsSectionProps) {
  const t = useT()
  if (props.status === 'loading') {
    return (
      <div role="status" aria-busy="true" aria-label={t('common.loading')} className="appear-late flex flex-col gap-3 py-2">
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
      </div>
    )
  }
  if (props.status === 'offline' || props.status === 'error') {
    const offline = props.status === 'offline'
    return (
      <Empty className={QUIET_EMPTY}>
        <EmptyHeader className={QUIET_EMPTY_HEADER}>
          <p className="type-item text-foreground">{t(offline ? 'story.comments.offlineTitle' : 'story.comments.errorTitle')}</p>
          {offline ? <p className="type-meta text-muted-foreground">{t('story.comments.offlineBody')}</p> : null}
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
          <p className="type-item text-foreground">{t('story.comments.emptyTitle')}</p>
          <p className="type-meta text-muted-foreground">{t('story.comments.pageEmptyBody')}</p>
        </EmptyHeader>
      </Empty>
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <ul aria-label={t('story.comments.list')} className="flex flex-col gap-4">
        {props.comments.map((comment) => (
          <PageCommentItem key={comment.id} comment={comment} actions={props} />
        ))}
      </ul>
      {props.hasMore ? (
        <Button variant="link" size="sm" className="self-start px-0" disabled={props.loadingMore} onClick={props.onMore}>
          {props.loadingMore ? <Spinner data-icon="inline-start" /> : null}
          {t('story.comments.more')}
        </Button>
      ) : null}
    </div>
  )
}

export function PageCommentsSection(props: PageCommentsSectionProps) {
  const t = useT()
  const headingId = useId()
  const composerId = useId()
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && props.canSend) {
      event.preventDefault()
      props.onSend()
    }
  }
  return (
    <section id={props.sectionId} aria-labelledby={headingId} data-slot="page-comments" className="mt-8 flex flex-col gap-4 border-t border-border pt-6 md:mt-10 md:gap-5 md:pt-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquareIcon aria-hidden="true" className="size-5 text-muted-foreground" />
          <h2 id={headingId} className="type-item text-foreground">
            {props.title}
          </h2>
          {props.totalCount > 0 ? <Badge variant="secondary">{props.totalCount}</Badge> : null}
        </div>
        <div role="group" aria-label={t('story.comments.sortLabel')} className="flex items-center gap-2">
          <Button
            variant={props.sort === 'newest' ? 'secondary' : 'ghost'}
            size="sm"
            aria-pressed={props.sort === 'newest'}
            onClick={() => props.onSortChange('newest')}
          >
            {t('story.comments.sort.newest')}
          </Button>
          <Button
            variant={props.sort === 'popular' ? 'secondary' : 'ghost'}
            size="sm"
            aria-pressed={props.sort === 'popular'}
            onClick={() => props.onSortChange('popular')}
          >
            {t('story.comments.sort.popular')}
          </Button>
        </div>
      </div>

      <div className="flex items-start gap-2">
        <Avatar aria-hidden="true" className="mt-2 shrink-0">
          <AvatarFallback>{props.viewerInitial}</AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Label htmlFor={composerId} className="sr-only">
            {t('story.comments.composer')}
          </Label>
          <InputGroup className="items-end">
            <InputGroupTextarea
              id={composerId}
              rows={1}
              value={props.text}
              maxLength={COMMENT_MAX_LENGTH}
              placeholder={t('story.comments.pagePlaceholder')}
              className="max-h-40 min-h-12 overflow-y-auto py-3 md:min-h-12"
              onChange={(event) => props.onTextChange(event.target.value)}
              onKeyDown={onKeyDown}
            />
            <InputGroupAddon align="inline-end" className="self-end py-0.5 pr-1.5">
              <InputGroupButton size="icon-sm" aria-label={t('story.comments.send')} disabled={!props.canSend} onClick={props.onSend}>
                {props.sending ? <Spinner /> : <SendIcon aria-hidden="true" />}
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
          <p className="text-muted-foreground type-meta">
            {props.online ? t('story.comments.limit', { max: COMMENT_MAX_LENGTH }) : t('story.comments.offlineDraft')}
          </p>
        </div>
      </div>

      <ThreadContent {...props} />
    </section>
  )
}
