import { InboxIcon, RadioIcon, RotateCcwIcon, SearchIcon, WifiOffIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia } from '@/components/ui/empty'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink } from '@/shared/ui'

import { personName, type InboxFilter, type InboxRow } from '../domain/support-admin'

import { useBlockedText } from './use-blocked-text'

export interface SupportInboxPaneProps {
  status: 'loading' | 'ready' | 'error'
  rows: readonly InboxRow[]
  filter: InboxFilter
  onFilterChange: (filter: InboxFilter) => void
  query: string
  onQueryChange: (query: string) => void
  selectedId: string | null
  online: boolean
  liveLost: boolean
  hasMore: boolean
  onLoadMore: () => void
  onRetry: () => void
}

const FILTERS: readonly InboxFilter[] = ['open', 'all', 'closed']

function InboxLine({ row, selected }: { row: InboxRow; selected: boolean }) {
  const t = useT()
  const { formatDate } = useIntl()
  const unread = row.unreadCount > 0
  const blockedText = useBlockedText()
  const hasSecondaryBadge = row.status !== 'open' || row.blockedUntil !== null
  return (
    <li className="min-w-0">
      <AppLink
        to="/admin/support"
        search={{ c: row.id }}
        aria-current={selected ? 'page' : undefined}
        className={cn(
          'flex min-w-0 items-start gap-3 border-l-2 border-transparent px-3.5 py-3.5 motion-safe:transition-colors',
          selected ? 'border-l-primary bg-accent/60' : 'hover:bg-secondary/70',
        )}
      >
        <Avatar aria-hidden="true" className="mt-0.5">
          <AvatarFallback>{Array.from(personName(row))[0]?.toUpperCase()}</AvatarFallback>
        </Avatar>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex min-w-0 items-baseline justify-between gap-2">
            <span data-free-name="" className="truncate type-item text-foreground">
              {personName(row)}
            </span>
            <span className="shrink-0 type-meta text-muted-foreground tabular-nums">
              {formatDate(row.lastMessageAt, { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric' })}
            </span>
          </span>
          {row.preview === null ? null : <span className={cn('line-clamp-2 type-meta wrap-anywhere', unread ? 'text-foreground' : 'text-muted-foreground')}>{row.preview}</span>}
          {unread || hasSecondaryBadge ? (
            <span className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {unread ? <Badge variant="accent">{t('support.admin.unread', { count: row.unreadCount })}</Badge> : null}
              {row.status === 'closed' ? <Badge variant="secondary">{t('support.status.closed')}</Badge> : null}
              {row.status === 'waiting_user' ? <Badge variant="secondary">{t('support.admin.status.waiting')}</Badge> : null}
              {row.blockedUntil === null ? null : <Badge variant="outline">{blockedText(row.blockedUntil)}</Badge>}
            </span>
          ) : null}
        </span>
      </AppLink>
    </li>
  )
}

function emptyCopy(filter: InboxFilter, hasQuery: boolean): { title: 'support.admin.empty.search.title' | 'support.admin.empty.closed.title' | 'support.admin.empty.all.title' | 'support.admin.empty.title'; body: 'support.admin.empty.search.body' | 'support.admin.empty.closed.body' | 'support.admin.empty.all.body' | 'support.admin.empty.body' } {
  if (hasQuery) return { title: 'support.admin.empty.search.title', body: 'support.admin.empty.search.body' }
  if (filter === 'closed') return { title: 'support.admin.empty.closed.title', body: 'support.admin.empty.closed.body' }
  if (filter === 'all') return { title: 'support.admin.empty.all.title', body: 'support.admin.empty.all.body' }
  return { title: 'support.admin.empty.title', body: 'support.admin.empty.body' }
}

export function SupportInboxPane({
  status,
  rows,
  filter,
  onFilterChange,
  query,
  onQueryChange,
  selectedId,
  online,
  liveLost,
  hasMore,
  onLoadMore,
  onRetry,
}: SupportInboxPaneProps) {
  const t = useT()
  const [draft, setDraft] = useState(query)
  const empty = emptyCopy(filter, query.trim() !== '')
  return (
    <section aria-label={t('support.admin.queue')} className="flex h-full min-w-0 flex-col">
      <div className="flex flex-col border-b border-border">
        <form
          role="search"
          className="px-3.5 pt-3 pb-1.5"
          onSubmit={(event) => {
            event.preventDefault()
            onQueryChange(draft.trim())
          }}
        >
          <InputGroup>
            <InputGroupAddon>
              <SearchIcon aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              type="search"
              aria-label={t('support.admin.search')}
              placeholder={t('common.table.searchPlaceholder')}
              enterKeyHint="search"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            {draft || query ? (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-sm"
                  aria-label={t('common.table.clearSearch')}
                  onClick={() => {
                    setDraft('')
                    onQueryChange('')
                  }}
                >
                  <XIcon aria-hidden="true" />
                </InputGroupButton>
              </InputGroupAddon>
            ) : null}
          </InputGroup>
        </form>
        <div className="scrollbar-none overflow-x-auto px-3.5">
          <Tabs value={filter} onValueChange={(value: InboxFilter) => onFilterChange(value)}>
            <TabsList variant="line" aria-label={t('support.admin.queue')} className="min-w-max gap-5 border-b-0">
              {FILTERS.map((value) => (
                <TabsTrigger key={value} value={value}>
                  {t(`support.admin.tab.${value}`)}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {!online ? (
          <div className="p-3">
            <Alert>
              <WifiOffIcon aria-hidden="true" />
              <AlertDescription>{t('support.admin.offline')}</AlertDescription>
            </Alert>
          </div>
        ) : liveLost ? (
          <p className="flex items-start gap-2 border-b border-border bg-secondary/50 px-3.5 py-2.5 text-pretty type-meta text-muted-foreground">
            <RadioIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{t('support.admin.live.lost')}</span>
          </p>
        ) : null}
        {status === 'loading' ? (
          <div role="status" aria-label={t('common.loading')} className="flex flex-col gap-3 p-3.5">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        ) : status === 'error' ? (
          <div className="p-3.5">
            <Alert variant="destructive">
              <AlertTitle>{t('support.admin.loadError')}</AlertTitle>
              <AlertAction>
                <Button variant="outline" size="sm" onClick={onRetry}>
                  <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                  {t('support.admin.retry')}
                </Button>
              </AlertAction>
            </Alert>
          </div>
        ) : rows.length === 0 ? (
          <Empty className="flex-none px-4 py-10 md:px-4">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <InboxIcon aria-hidden="true" />
              </EmptyMedia>
              <p className="type-item text-foreground">{t(empty.title)}</p>
              <EmptyDescription>{t(empty.body)}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <ul aria-label={t('support.admin.title')} className="flex flex-col divide-y divide-border">
              {rows.map((row) => (
                <InboxLine key={row.id} row={row} selected={row.id === selectedId} />
              ))}
            </ul>
            {hasMore ? (
              <Button variant="ghost" className="my-2 self-center" onClick={onLoadMore}>
                {t('support.admin.loadMore')}
              </Button>
            ) : null}
          </>
        )}
      </div>
    </section>
  )
}
