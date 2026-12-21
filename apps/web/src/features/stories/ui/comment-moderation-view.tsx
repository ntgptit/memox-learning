import { CheckIcon, EyeOffIcon, RotateCcwIcon, Trash2Icon, WifiOffIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, adminPageVariants, AppLink, DataTableRowMenu } from '@/shared/ui'

import { REPORT_REASON_MESSAGES } from '../domain/story-comments'
import { reasonsByCount, writerName, type ReportedComment } from '../domain/story-moderation'

export interface CommentModerationViewProps {
  status: 'loading' | 'error' | 'offline' | 'ready'
  items: readonly ReportedComment[]
  busy: boolean
  onReload: () => void
  onKeep: (item: ReportedComment) => void
  onHide: (item: ReportedComment) => void
  onDelete: (item: ReportedComment) => void
  onBan: (item: ReportedComment) => void
  onUnban: (item: ReportedComment) => void
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.closest('input, textarea, select, [contenteditable="true"], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [role="combobox"]') !== null
}

function hasOpenOverlay(): boolean {
  if (typeof document === 'undefined') return false
  return document.querySelector('[role="menu"], [role="listbox"], [role="combobox"][aria-expanded="true"], [role="dialog"], [role="alertdialog"]') !== null
}

function ReportedRow({
  item,
  busy,
  focused,
  onFocus,
  rowRef,
  onKeep,
  onHide,
  onDelete,
  onBan,
  onUnban,
}: {
  item: ReportedComment
  busy: boolean
  focused: boolean
  onFocus: () => void
  rowRef: (node: HTMLLIElement | null) => void
} & Pick<CommentModerationViewProps, 'onKeep' | 'onHide' | 'onDelete' | 'onBan' | 'onUnban'>) {
  const t = useT()
  const { formatDate } = useIntl()
  const name = writerName(item, { deleted: t('story.comments.deletedUser'), unnamed: t('story.comments.reader') })
  const reasons = reasonsByCount(item.reasons)
    .map(({ reason, count }) => t('admin.stories.comments.reasonCount', { reason: t(REPORT_REASON_MESSAGES[reason]), count }))
    .join(', ')
  const ban =
    item.authorBannedUntil === null
      ? null
      : item.authorBannedUntil === 'forever'
        ? t('admin.stories.comments.bannedForever')
        : t('admin.stories.comments.bannedUntil', { date: formatDate(new Date(item.authorBannedUntil), { day: 'numeric', month: 'numeric', year: 'numeric' }) })

  return (
    <li
      ref={rowRef}
      tabIndex={-1}
      data-focused={focused ? '' : undefined}
      onClick={onFocus}
      className={cn(
        'flex min-w-0 flex-col gap-4 p-4 outline-none motion-safe:transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:flex-row lg:items-start lg:gap-6 md:px-5',
        focused && 'bg-accent/25 ring-2 ring-inset ring-ring/50',
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-3 lg:grid lg:grid-cols-12 lg:gap-5">
        <div className="flex min-w-0 flex-col gap-1.5 lg:col-span-4">
          <div className="flex flex-wrap items-center gap-2">
            <span data-free-name="" className="text-pretty type-item text-foreground">
              {name}
            </span>
            {item.status === 'auto_hidden' ? <Badge variant="outline">{t('admin.stories.comments.autoHidden')}</Badge> : null}
            <Badge variant="secondary">{t('admin.stories.comments.reports', { count: item.reportCount })}</Badge>
          </div>
          <p className="text-pretty type-meta text-muted-foreground">
            {item.chapterId === null
              ? t('admin.stories.comments.whereStory', { story: item.storyTitle })
              : t('admin.stories.comments.where', { story: item.storyTitle, position: item.chapterPosition ?? 0, chapter: item.chapterTitle ?? '' })}
          </p>
          {ban === null ? null : <p className="type-meta text-destructive">{ban}</p>}
          {item.chapterId === null ? (
            <AppLink to="/stories/$storyId" params={{ storyId: item.storyId }} className={buttonVariants({ variant: 'link', size: 'sm', className: 'self-start px-0' })}>
              {t('admin.stories.comments.openStory')}
            </AppLink>
          ) : (
            <AppLink to="/stories/$storyId/chapters/$chapterId" params={{ storyId: item.storyId, chapterId: item.chapterId }} className={buttonVariants({ variant: 'link', size: 'sm', className: 'self-start px-0' })}>
              {t('admin.stories.comments.openChapter')}
            </AppLink>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-2 lg:col-span-8">
          <p className="rounded-2xl border border-border bg-secondary/50 px-3.5 py-2.5 text-pretty break-words type-body whitespace-pre-line text-foreground">
            {item.body}
          </p>
          {reasons === '' ? null : <p className="text-pretty type-meta text-muted-foreground">{t('admin.stories.comments.reasons', { reasons })}</p>}
          {item.notes.map((note) => (
            <p key={note} className="text-pretty break-words type-meta text-muted-foreground">
              {t('admin.stories.comments.note', { note })}
            </p>
          ))}
        </div>
      </div>

      <div className="flex min-w-0 shrink-0 flex-col gap-2 lg:items-end">
        <ActionGroup className="gap-2">
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => onKeep(item)}>
            <CheckIcon data-icon="inline-start" aria-hidden="true" />
            {t('admin.stories.comments.quickKeep')}
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => onHide(item)}>
            <EyeOffIcon data-icon="inline-start" aria-hidden="true" />
            {t('admin.stories.comments.quickHide')}
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => onDelete(item)}>
            <Trash2Icon data-icon="inline-start" aria-hidden="true" />
            {t('admin.stories.comments.quickDelete')}
          </Button>
        </ActionGroup>
        <div className="flex items-center justify-end gap-2">
          {item.authorId !== null && item.authorBannedUntil === null ? (
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => onBan(item)}>
              {t('admin.stories.comments.quickBan')}
            </Button>
          ) : null}
          <DataTableRowMenu label={t('admin.stories.comments.actions', { name })} disabled={busy}>
            <DropdownMenuItem onClick={() => onKeep(item)}>{t('admin.stories.comments.keep')}</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onHide(item)}>{t('admin.stories.comments.hide')}</DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onClick={() => onDelete(item)}>
              {t('admin.stories.comments.delete')}
            </DropdownMenuItem>
            {item.authorId === null ? null : (
              <>
                <DropdownMenuSeparator />
                {item.authorBannedUntil === null ? (
                  <DropdownMenuItem variant="destructive" onClick={() => onBan(item)}>
                    {t('admin.stories.comments.ban')}
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onClick={() => onUnban(item)}>{t('admin.stories.comments.unban')}</DropdownMenuItem>
                )}
              </>
            )}
          </DataTableRowMenu>
        </div>
      </div>
    </li>
  )
}

export function CommentModerationView({ status, items, busy, onReload, ...actions }: CommentModerationViewProps) {
  const t = useT()
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const focusedIdRef = useRef<string | null>(null)
  const rowRefs = useRef<Map<string, HTMLLIElement>>(new Map())

  const updateFocusedId = (nextId: string | null) => {
    focusedIdRef.current = nextId
    setFocusedId(nextId)
  }

  useEffect(() => {
    if (status !== 'ready' || items.length === 0) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || isTypingTarget(event.target) || hasOpenOverlay()) return
      if (event.key !== 'j' && event.key !== 'J' && event.key !== 'k' && event.key !== 'K') return
      event.preventDefault()
      const delta = event.key === 'j' || event.key === 'J' ? 1 : -1
      const currentIndex = focusedIdRef.current === null ? -1 : items.findIndex((item) => item.id === focusedIdRef.current)
      const nextIndex = currentIndex < 0 ? (delta > 0 ? 0 : items.length - 1) : Math.max(0, Math.min(items.length - 1, currentIndex + delta))
      const targetItem = items[nextIndex]
      if (targetItem === undefined) return
      updateFocusedId(targetItem.id)
      const node = rowRefs.current.get(targetItem.id)
      node?.focus()
      node?.scrollIntoView?.({ block: 'nearest' })
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [items, status])

  return (
    <div className={adminPageVariants({ measure: 'standard', density: 'compact' })}>
      <header data-part="ph" className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-balance type-title text-foreground max-md:sr-only">{t('admin.stories.comments.title')}</h1>
          <p className="text-pretty type-meta text-muted-foreground">{t('admin.stories.comments.subtitle')}</p>
        </div>
        {status === 'ready' && items.length > 0 ? (
          <p className="hidden type-meta text-muted-foreground lg:block">{t('admin.stories.comments.shortcutHint')}</p>
        ) : null}
      </header>
      {status === 'loading' ? (
        <div role="status" aria-label={t('common.loading')} className="flex flex-col gap-2">
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
        </div>
      ) : status === 'error' || status === 'offline' ? (
        <Alert variant={status === 'offline' ? 'default' : 'destructive'}>
          {status === 'offline' ? <WifiOffIcon aria-hidden="true" /> : null}
          <AlertTitle>{t('admin.stories.comments.loadFailed')}</AlertTitle>
          {status === 'offline' ? <AlertDescription>{t('common.table.offline')}</AlertDescription> : null}
          <AlertAction>
            <Button variant="outline" size="sm" onClick={onReload}>
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {t('common.retry')}
            </Button>
          </AlertAction>
        </Alert>
      ) : items.length === 0 ? (
        <div className="flex flex-col gap-1 rounded-3xl border border-dashed border-border px-5 py-10 text-center">
          <p className="type-body text-foreground">{t('admin.stories.comments.empty')}</p>
          <p className="text-pretty type-meta text-muted-foreground">{t('admin.stories.comments.emptyBody')}</p>
        </div>
      ) : (
        <ul aria-label={t('admin.stories.comments.title')} aria-busy={busy || undefined} className="flex flex-col divide-y divide-border overflow-hidden rounded-3xl border border-border bg-surface-raised shadow-card-rest">
          {items.map((item) => (
            <ReportedRow
              key={item.id}
              item={item}
              busy={busy}
              focused={focusedId === item.id}
              onFocus={() => updateFocusedId(item.id)}
              rowRef={(node) => {
                if (node === null) rowRefs.current.delete(item.id)
                else rowRefs.current.set(item.id, node)
              }}
              {...actions}
            />
          ))}
        </ul>
      )}
    </div>
  )
}
