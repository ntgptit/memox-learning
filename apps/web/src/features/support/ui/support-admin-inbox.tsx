import { InboxIcon, RotateCcwIcon, SearchIcon, WifiOffIcon, XIcon } from 'lucide-react'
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
  return (
    <li className="min-w-0">
      <AppLink
        to="/admin/support"
        search={{ c: row.id }}
        aria-current={selected ? 'page' : undefined}
        className={cn(
          'flex min-w-0 items-start gap-3 border-l-4 border-transparent px-3 py-4 motion-safe:transition-colors',
          selected ? 'border-l-primary bg-accent' : 'hover:bg-chip',
        )}
      >
        <Avatar aria-hidden="true">
          <AvatarFallback>{Array.from(personName(row))[0]?.toUpperCase()}</AvatarFallback>
        </Avatar>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2">
            <span data-free-name="" className="truncate type-item text-foreground">
              {personName(row)}
            </span>
            <span className="shrink-0 type-meta text-muted-foreground tabular-nums">
              {formatDate(row.lastMessageAt, { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric' })}
            </span>
          </span>
          {row.preview === null ? null : <span className={cn('line-clamp-2 type-meta wrap-anywhere', unread ? 'text-foreground' : 'text-muted-foreground')}>{row.preview}</span>}
          {unread || row.status === 'closed' || row.blockedUntil !== null ? (
            <span className="flex flex-wrap gap-1.5">
              {unread ? <Badge variant="default">{t('support.admin.unread', { count: row.unreadCount })}</Badge> : null}
              {row.status === 'closed' ? <Badge variant="secondary">{t('support.status.closed')}</Badge> : null}
              {row.blockedUntil === null ? null : <Badge variant="outline">{blockedText(row.blockedUntil)}</Badge>}
            </span>
          ) : null}
        </span>
      </AppLink>
    </li>
  )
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
  return (
    <section aria-label={t('support.admin.queue')} className="flex h-full min-w-0 flex-col">
      <div className="flex flex-col gap-3 border-b border-border p-4">
        <form
          role="search"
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
              placeholder={t('support.admin.search')}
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
        <Tabs value={filter} onValueChange={(value: InboxFilter) => onFilterChange(value)}>
          <TabsList aria-label={t('support.admin.queue')} className="grid w-full grid-cols-3">
            {FILTERS.map((value) => (
              <TabsTrigger key={value} value={value} className="px-2">
                {t(`support.admin.tab.${value}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        {!online ? (
          <Alert>
            <WifiOffIcon aria-hidden="true" />
            <AlertDescription>{t('support.admin.offline')}</AlertDescription>
          </Alert>
        ) : liveLost ? (
          <p className="px-4 py-3 text-pretty type-meta text-muted-foreground">{t('support.admin.live.lost')}</p>
        ) : null}
        {status === 'loading' ? (
          <div role="status" aria-label={t('common.loading')} className="flex flex-col gap-2">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        ) : status === 'error' ? (
          <Alert variant="destructive">
            <AlertTitle>{t('support.admin.loadError')}</AlertTitle>
            <AlertAction>
              <Button variant="outline" size="sm" onClick={onRetry}>
                <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                {t('support.admin.retry')}
              </Button>
            </AlertAction>
          </Alert>
        ) : rows.length === 0 ? (
          <Empty className="flex-none px-4 md:px-4">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <InboxIcon aria-hidden="true" />
              </EmptyMedia>
              <p className="type-item text-foreground">{t('support.admin.empty.title')}</p>
              <EmptyDescription>{t('support.admin.empty.body')}</EmptyDescription>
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
              <Button variant="ghost" className="self-center" onClick={onLoadMore}>
                {t('support.admin.loadMore')}
              </Button>
            ) : null}
          </>
        )}
      </div>
    </section>
  )
}
