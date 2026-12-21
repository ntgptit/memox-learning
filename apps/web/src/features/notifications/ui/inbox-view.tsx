import { CheckIcon, ListFilterIcon, SettingsIcon, WifiOffIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, AppLink, CoverIllustration, EMPTY_STATE_ILLUSTRATION, SettingsGroupLabel } from '@/shared/ui'

import { NotificationRow, type NotificationRowModel } from './notification-row'

export type InboxSection = 'waiting' | 'unread' | 'earlier'

export interface InboxViewProps {
  status: 'loading' | 'ready' | 'error'
  online: boolean
  syncProblem: string | null
  sections: readonly { id: InboxSection; rows: readonly NotificationRowModel[] }[]
  categories: readonly string[]
  category: string | null
  unreadBy?: Readonly<Record<string, number>>
  unreadCount?: number
  unreadOnly?: boolean
  hasUnread: boolean
  gone: boolean
  onCategory: (category: string | null) => void
  onUnreadOnly?: (next: boolean) => void
  onOpen: (id: string) => void
  onReadAll: () => void
  onCloseGone: () => void
}

const ALL = 'all'
const CARD = 'rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest md:p-6'
const SECTION_LABEL: Readonly<Record<InboxSection, MessageId>> = {
  waiting: 'notification.section.waiting',
  unread: 'notification.section.unread',
  earlier: 'notification.section.earlier',
}

function CategoryChips({
  categories,
  category,
  unreadBy,
  onCategory,
  className,
}: Pick<InboxViewProps, 'categories' | 'category' | 'unreadBy' | 'onCategory'> & { className: string }) {
  const t = useT()
  return (
    <ToggleGroup
      data-filter-bar=""
      aria-label={t('notification.filter.label')}
      value={[category ?? ALL]}
      onValueChange={(value: string[]) => value[0] !== undefined && onCategory(value[0] === ALL ? null : value[0])}
      className={className}
    >
      <ToggleGroupItem value={ALL}>{t('notification.filter.all')}</ToggleGroupItem>
      {categories.map((item) => {
        const label = t(`notification.category.${item}` as MessageId)
        const count = unreadBy?.[item] ?? 0
        return (
          <ToggleGroupItem key={item} value={item} aria-label={label}>
            <span>{label}</span>
            {count > 0 ? (
              <span aria-hidden="true" className="ml-1 rounded-full bg-surface-raised px-2 type-meta text-muted-foreground tabular-nums">
                {count}
              </span>
            ) : null}
          </ToggleGroupItem>
        )
      })}
    </ToggleGroup>
  )
}

export function InboxView(props: InboxViewProps) {
  const t = useT()
  const total = props.sections.reduce((sum, section) => sum + section.rows.length, 0)
  const unreadOnly = props.unreadOnly ?? false
  const isFiltered = props.category !== null || unreadOnly
  const unreadCount =
    props.unreadCount ??
    props.sections.reduce((sum, section) => sum + section.rows.filter((row) => row.unread || row.waiting).length, 0)
  const showTray = props.status === 'ready' && (props.categories.length > 1 || props.hasUnread || isFiltered)

  const resetFilters = () => {
    props.onCategory(null)
    props.onUnreadOnly?.(false)
  }

  let body: ReactNode
  if (props.status === 'loading') {
    body = (
      <div role="status" aria-busy="true" aria-label={t('common.loading')} className={cn('flex flex-col gap-3', CARD)}>
        <span className="sr-only type-meta">{t('common.loading')}</span>
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    )
  } else if (props.status === 'error') {
    body = (
      <div className={CARD}>
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t('notification.error.title')}</EmptyTitle>
            <EmptyDescription>{t('notification.error.body')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    )
  } else if (total === 0 && !isFiltered) {
    body = (
      <div className={CARD}>
        <Empty>
          <EmptyHeader>
            <EmptyMedia>
              <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-NOTIFICATIONS-EMPTY']} seed="ST-C-NOTIFICATIONS-EMPTY" className="size-28" />
            </EmptyMedia>
            <EmptyTitle>{t('notification.empty.title')}</EmptyTitle>
            <EmptyDescription>{t('notification.empty.body')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    )
  } else if (total === 0) {
    body = (
      <div className={CARD}>
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{t('notification.empty.filtered')}</EmptyTitle>
            <EmptyDescription>{t('notification.empty.filteredBody')}</EmptyDescription>
          </EmptyHeader>
          <Button variant="outline" size="sm" onClick={resetFilters}>
            {t('notification.action.resetFilter')}
          </Button>
        </Empty>
      </div>
    )
  } else {
    body = props.sections
      .filter((section) => section.rows.length > 0)
      .map((section, index) => (
        <section key={section.id} aria-labelledby={`inbox-${section.id}`} className="flex flex-col">
          <SettingsGroupLabel id={`inbox-${section.id}`} data-part={index === 0 ? 'sgl' : `sgl-${index + 1}`} className="mt-0 mb-3">
            {t(SECTION_LABEL[section.id])}
          </SettingsGroupLabel>
          <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-4xl border border-border bg-surface-raised shadow-card-rest">
            {section.rows.map((row, rowIndex) => (
              <NotificationRow key={row.id} row={row} part={`notif-${index + 1}-${rowIndex + 1}`} onOpen={() => props.onOpen(row.id)} />
            ))}
          </ul>
        </section>
      ))
  }

  return (
    <div className="relative isolate flex flex-1 flex-col bg-surface-tint pb-12 md:pb-16">
      <div className="relative mx-auto w-full max-w-312 md:px-6 md:pt-4">
        <section
          data-part="band"
          className={cn(
            'dark scheme-stage overflow-x-clip rounded-b-4xl bg-stage text-foreground shadow-paper-lift md:rounded-4xl',
            showTray ? 'px-4 pt-4 pb-8 md:px-10 md:pt-8 md:pb-14' : 'px-4 pt-4 pb-6 md:px-10 md:pt-8 md:pb-8',
          )}
        >
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-6">
            <div className="flex min-w-0 max-w-3xl flex-1 flex-col gap-2">
              <h1 data-part="h1" aria-label={t('notification.title')} className="max-md:sr-only type-display text-foreground">
                {glueLastWord(t('notification.title'))}
              </h1>
              <p className="text-pretty text-muted-foreground type-lead">
                {t('notification.summary.unread', { count: unreadCount })}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button data-part="more" variant="outline" size="sm" disabled={!props.hasUnread} onClick={props.onReadAll}>
                <CheckIcon data-icon="inline-start" aria-hidden="true" />
                {t('notification.action.read_all')}
              </Button>
              <AppLink
                to="/settings/$group"
                params={{ group: 'notifications' }}
                aria-label={t('notification.action.settings')}
                className={buttonVariants({ variant: 'outline', size: 'icon-sm' })}
              >
                <SettingsIcon aria-hidden="true" />
              </AppLink>
            </div>
          </div>
        </section>
        {showTray ? (
          <div className="relative mx-4 -mt-6 rounded-4xl border border-border bg-surface-raised p-4 shadow-popover-elevated md:mx-10 md:-mt-10 md:p-5">
            <div className="hidden md:flex md:flex-wrap md:items-center md:justify-between md:gap-3">
              {props.categories.length > 1 ? (
                <CategoryChips categories={props.categories} category={props.category} unreadBy={props.unreadBy} onCategory={props.onCategory} className="flex flex-wrap" />
              ) : (
                <span />
              )}
              <Button variant={unreadOnly ? 'secondary' : 'outline'} size="sm" aria-pressed={unreadOnly} onClick={() => props.onUnreadOnly?.(!unreadOnly)}>
                {t('notification.filter.unreadOnly')}
              </Button>
            </div>
            <ActionGroup className="md:hidden">
              {props.categories.length > 1 ? (
                <Sheet>
                  <SheetTrigger render={<Button variant="outline" size="sm" />}>
                    <ListFilterIcon data-icon="inline-start" aria-hidden="true" />
                    {props.category === null ? t('notification.filter.label') : t(`notification.category.${props.category}` as MessageId)}
                  </SheetTrigger>
                  <SheetContent side="bottom" closeLabel={t('common.close')}>
                    <SheetHeader>
                      <SheetTitle>{t('notification.filter.label')}</SheetTitle>
                    </SheetHeader>
                    <SheetBody>
                      <CategoryChips categories={props.categories} category={props.category} unreadBy={props.unreadBy} onCategory={props.onCategory} className="w-full max-w-full flex-wrap" />
                    </SheetBody>
                  </SheetContent>
                </Sheet>
              ) : null}
              <Button variant={unreadOnly ? 'secondary' : 'outline'} size="sm" aria-pressed={unreadOnly} onClick={() => props.onUnreadOnly?.(!unreadOnly)}>
                {t('notification.filter.unreadOnly')}
              </Button>
            </ActionGroup>
          </div>
        ) : null}
      </div>
      <div className="mx-auto flex w-full max-w-312 flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
        {props.online ? null : (
          <Alert>
            <WifiOffIcon aria-hidden="true" />
            <AlertTitle>{t('notification.offline')}</AlertTitle>
          </Alert>
        )}
        {props.syncProblem === null || !props.online ? null : (
          <Alert>
            <WifiOffIcon aria-hidden="true" />
            <AlertTitle>{props.syncProblem}</AlertTitle>
            <AlertDescription>{t('notification.offline')}</AlertDescription>
          </Alert>
        )}
        {body}
      </div>
      <Dialog open={props.gone} onOpenChange={(open) => !open && props.onCloseGone()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('notification.gone.title')}</DialogTitle>
            <DialogDescription>{t('notification.gone.body')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={props.onCloseGone}>{t('common.close')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
