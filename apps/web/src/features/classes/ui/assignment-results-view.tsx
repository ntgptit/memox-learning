import { CheckIcon, ChevronLeftIcon, ListChecksIcon, RotateCcwIcon, SearchIcon, UndoIcon, UsersIcon, WifiOffIcon, XIcon, type LucideIcon } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useIntl } from 'react-intl'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import { AppLink, ConfirmDialog } from '@/shared/ui'

import type { AssignmentMode, GradingPolicy } from '../data/assignment-rpc'
import { assignmentInsightsOf, parseScoreText, type AssignmentInsights } from '../domain/assignment-insights'
import type { DueOf } from '../domain/my-classes-page'

import { AssignmentInsightsPanel } from './assignment-insights-panel'
import { ClassMenu, type ClassMenuEntry } from './class-menu'
import { ClassStage } from './class-stage'
import { useDueWords } from './use-due-words'

export type ResultFilter = 'all' | 'pending' | 'done' | 'not_started'

export interface ResultRow {
  userId: string
  name: string
  initials: string
  inClass: boolean
  status: 'done' | 'in_progress' | 'pending' | 'not_started'
  attempts: number
  pendingCount: number
  submittedAt: string | null
  late: boolean
  score: string | null
}

export interface AssignmentResultsViewProps {
  status: 'loading' | 'error' | 'offline' | 'notFound' | 'ready'
  onRetry: () => void
  classId: string
  className: string
  title: string
  mode: AssignmentMode
  due: DueOf
  policy: GradingPolicy
  revoked: boolean
  stats: { done: number; pending: number; notStarted: number; total: number }
  insights?: AssignmentInsights
  filter: ResultFilter
  onFilterChange: (filter: ResultFilter) => void
  rows: readonly ResultRow[]
  onDecide: (userId: string) => void
  onPolicy: (policy: GradingPolicy) => void
  onTargets: () => void
  revoke: { open: boolean; onOpenChange: (open: boolean) => void; onConfirm: () => void; pending: boolean }
  sheets: ReactNode
}

const PAGE_SHELL = 'relative isolate flex flex-1 flex-col bg-surface-tint pb-12 md:pb-16'
const nth = (base: string, index: number) => (index === 0 ? base : `${base}-${index + 1}`)
const upperFirst = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1)
const lowerFirst = (text: string) => text.charAt(0).toLocaleLowerCase() + text.slice(1)
const POLICIES: readonly GradingPolicy[] = ['first', 'highest', 'latest']
const POLICY_LABEL = { first: 'class.results.policyFirst', highest: 'class.results.policyHighest', latest: 'class.results.policyLatest' } as const
const POLICY_LINE = { first: 'class.results.policy.first', highest: 'class.results.policy.highest', latest: 'class.results.policy.latest' } as const

const normalizeSearch = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().trim()

function useMeta() {
  const t = useT()
  const { formatTime, formatDate } = useIntl()
  return (row: ResultRow) => {
    if (row.status === 'not_started') return row.inClass ? null : upperFirst(t('class.results.left'))
    const parts = [row.inClass ? null : t('class.results.left'), t('class.mine.badge.attempts', { count: row.attempts })]
    if (row.pendingCount > 0) parts.push(t('class.results.pendingAttempts', { count: row.pendingCount }))
    if (row.status !== 'pending' && row.status !== 'in_progress' && row.submittedAt !== null) {
      parts.push(t('class.results.submitted', { date: `${formatTime(row.submittedAt, { hour: '2-digit', minute: '2-digit' })}, ${formatDate(row.submittedAt, { day: 'numeric', month: 'numeric' })}` }))
    }
    if (row.late) parts.push(t('class.results.late'))
    return parts
      .filter((part) => part !== null)
      .map((part, index) => (index === 0 ? upperFirst(part) : lowerFirst(part)))
      .join(', ')
  }
}

function pickFilter(filters: readonly { value: ResultFilter }[], value: string[], onChange: (filter: ResultFilter) => void) {
  const next = filters.find((item) => item.value === value[0])
  if (next !== undefined) onChange(next.value)
}

function ResultLine({ row, part, revoked, onDecide }: { row: ResultRow; part: string; revoked: boolean; onDecide: () => void }) {
  const t = useT()
  const meta = useMeta()
  const metaText = meta(row)
  const hasPending = row.pendingCount > 0
  return (
    <li data-part={part} className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 py-3 md:flex-nowrap">
      <Avatar size="lg" aria-hidden="true">
        <AvatarFallback>{row.initials}</AvatarFallback>
      </Avatar>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn('truncate type-item', row.inClass ? 'text-foreground' : 'text-muted-foreground')}>{row.name}</span>
        {metaText === null ? null : <span className="type-meta text-muted-foreground">{metaText}</span>}
      </span>
      <span className="flex flex-wrap items-center gap-2 max-md:w-full max-md:pl-14 md:w-52 md:shrink-0 md:flex-nowrap md:justify-end">
        {hasPending ? (
          <>
            <Badge variant="accent" aria-hidden="true">{t('class.results.filterPending')}</Badge>
            {revoked ? null : (
              <Button variant="outline" size="sm" aria-label={t('class.results.reviewOf', { name: row.name })} onClick={onDecide}>
                {t('class.results.review')}
              </Button>
            )}
          </>
        ) : row.status === 'not_started' ? (
          <Badge variant="secondary">{t('class.results.notStartedPill')}</Badge>
        ) : row.status === 'in_progress' ? (
          <Badge variant="secondary">{t('class.results.inProgress')}</Badge>
        ) : (
          <Badge variant="success">
            <CheckIcon data-icon="inline-start" aria-hidden="true" />
            {t('class.results.submittedPill')}
          </Badge>
        )}
      </span>
      <span className={cn('type-item tabular-nums max-md:pl-14 md:w-24 md:shrink-0 md:text-right', row.score === null ? 'text-muted-foreground max-md:hidden' : row.inClass ? 'text-foreground' : 'text-muted-foreground')}>
        {row.score ?? '—'}
      </span>
    </li>
  )
}

function useMenu(props: AssignmentResultsViewProps): ClassMenuEntry[] {
  const t = useT()
  if (props.revoked) return []
  const policy = (value: GradingPolicy): ClassMenuEntry => ({ icon: (value === props.policy ? CheckIcon : ListChecksIcon) as LucideIcon, label: t(POLICY_LABEL[value]), onSelect: () => props.onPolicy(value) })
  return [...POLICIES.map(policy), { icon: UsersIcon, label: t('class.targets.open'), onSelect: props.onTargets }, { icon: UndoIcon, label: t('class.results.revoke'), onSelect: () => props.revoke.onOpenChange(true), destructive: true }]
}

export function AssignmentResultsView(props: AssignmentResultsViewProps) {
  const t = useT()
  const words = useDueWords()
  const entries = useMenu(props)
  const [query, setQuery] = useState('')
  const { status, onRetry, classId, className, title, mode, due, policy, revoked, stats, filter, onFilterChange, rows, onDecide, revoke, sheets } = props
  const fallbackInsights = useMemo(
    () => assignmentInsightsOf(stats.done, stats.total, rows.map((row) => parseScoreText(row.score)).filter((sample) => sample !== null)),
    [rows, stats.done, stats.total],
  )
  const insights = props.insights ?? fallbackInsights
  const normalizedQuery = normalizeSearch(query)
  const visibleRows = normalizedQuery === '' ? rows : rows.filter((row) => normalizeSearch(row.name).includes(normalizedQuery))
  const back = (
    <AppLink data-part="back" to="/teach/classes/$classId" params={{ classId }} className="inline-flex min-h-11 items-center gap-1 self-start type-label text-muted-foreground hover:text-foreground max-md:hidden">
      <ChevronLeftIcon aria-hidden="true" className="size-4" />
      {className}
    </AppLink>
  )
  const filters: { value: ResultFilter; label: string }[] = [
    { value: 'all', label: `${t('class.results.filterAll')}, ${stats.total}` },
    { value: 'pending', label: `${t('class.results.filterPending')}, ${stats.pending}` },
    { value: 'done', label: `${t('class.results.filterDone')}, ${stats.done}` },
    { value: 'not_started', label: `${t('class.results.filterNotStarted')}, ${stats.notStarted}` },
  ]
  if (status !== 'ready') {
    return (
      <div className={PAGE_SHELL}>
        <div className="mx-auto flex w-full max-w-312 flex-col gap-6 px-4 pt-6 md:px-6">
          {back}
          {status === 'loading' ? (
            <div role="status" aria-label={t('common.loading')} className="flex flex-col gap-4 rounded-4xl border border-border bg-surface-raised p-6 shadow-card-rest">
              <Skeleton className="h-16" />
              <Skeleton className="h-44" />
              <Skeleton className="h-18" />
            </div>
          ) : status === 'notFound' ? (
            <div className="rounded-4xl border border-border bg-surface-raised p-6 shadow-card-rest">
              <Empty>
                <EmptyHeader>
                  <EmptyTitle>{t('class.results.notFoundTitle')}</EmptyTitle>
                  <EmptyDescription>{t('class.results.notFoundBody')}</EmptyDescription>
                </EmptyHeader>
                <EmptyContent>
                  <AppLink to="/teach/classes" className={buttonVariants({ variant: 'outline' })}>
                    {t('class.teach.title')}
                  </AppLink>
                </EmptyContent>
              </Empty>
            </div>
          ) : (
            <Alert variant={status === 'offline' ? 'default' : 'destructive'}>
              {status === 'offline' ? <WifiOffIcon aria-hidden="true" /> : null}
              <AlertTitle>{t(status === 'offline' ? 'class.myClasses.offlineTitle' : 'class.results.errorTitle')}</AlertTitle>
              <AlertDescription>{t(status === 'offline' ? 'class.myClasses.offlineBody' : 'class.teach.errorBody')}</AlertDescription>
              <AlertAction>
                <Button variant="outline" size="sm" onClick={onRetry}>
                  <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                  {t('common.retry')}
                </Button>
              </AlertAction>
            </Alert>
          )}
        </div>
      </div>
    )
  }
  return (
    <div className={PAGE_SHELL}>
      <ClassStage part="band" labelledBy="assignment-results-title" glow="class" tray={<AssignmentInsightsPanel stats={stats} insights={insights} />}>
        <div className="flex flex-col gap-3 md:gap-4">
          {back}
          <header data-part="ph" className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <h1 id="assignment-results-title" data-part="ph/h1" data-free-name="" aria-label={title} className="max-w-3xl text-balance type-title text-foreground">
                {glueLastWord(title)}
              </h1>
              <p data-part="ph/lead" className="type-lead text-muted-foreground">
                {t(mode === 'mock' ? 'class.assign.mock' : 'class.assign.practice')}. {words.chip(due)}. {upperFirst(t(POLICY_LINE[policy]))}.
              </p>
            </div>
            {entries.length === 0 ? null : <ClassMenu part="ph/more" label={t('class.results.menu')} entries={entries} />}
          </header>
        </div>
      </ClassStage>
      <div className="mx-auto flex w-full max-w-312 flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
        {revoked ? (
          <Alert>
            <AlertTitle>{t('class.results.revokedNote')}</AlertTitle>
          </Alert>
        ) : null}
        <section aria-label={t('class.results.listLabel')} className="flex flex-col gap-4 rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest md:p-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div data-filter-bar="">
              <ToggleGroup data-part="filter" aria-label={t('class.results.filter')} value={[filter]} onValueChange={(value: string[]) => pickFilter(filters, value, onFilterChange)} className="flex-wrap">
                {filters.map((item) => <ToggleGroupItem key={item.value} value={item.value}>{item.label}</ToggleGroupItem>)}
              </ToggleGroup>
            </div>
            <div role="search" className="w-full lg:max-w-xs">
              <InputGroup size="compact">
                <InputGroupAddon><SearchIcon aria-hidden="true" /></InputGroupAddon>
                <InputGroupInput type="text" enterKeyHint="search" aria-label={t('class.detail.searchStudentsLabel')} placeholder={t('class.detail.searchStudents')} value={query} onChange={(event) => setQuery(event.target.value)} />
                {query === '' ? null : (
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton size="icon-sm" aria-label={t('common.table.clearSearch')} onClick={() => setQuery('')}><XIcon aria-hidden="true" /></InputGroupButton>
                  </InputGroupAddon>
                )}
              </InputGroup>
            </div>
          </div>
          {rows.length === 0 ? (
            <p className="border-t border-border pt-4 type-body text-muted-foreground">{t('class.results.empty')}</p>
          ) : visibleRows.length === 0 ? (
            <div className="flex flex-col items-start gap-3 border-t border-border pt-4">
              <p className="type-body text-muted-foreground">{t('class.results.noMatch')}</p>
              <Button variant="outline" size="sm" onClick={() => setQuery('')}>{t('class.mine.filterReset')}</Button>
            </div>
          ) : (
            <div>
              <div aria-hidden="true" className="hidden items-center gap-4 border-t border-border pt-4 pb-2 type-label text-muted-foreground md:flex">
                <span className="min-w-0 flex-1">{t('class.results.colLearner')}</span>
                <span className="w-52 shrink-0 text-right">{t('class.results.colStatus')}</span>
                <span className="w-24 shrink-0 text-right">{t('class.results.colScore')}</span>
              </div>
              <ul data-part="rows" className="flex flex-col divide-y divide-border border-t border-border">
                {visibleRows.map((row, index) => (
                  <ResultLine key={row.userId} row={row} part={`rows/${nth('row', index)}`} revoked={revoked} onDecide={() => onDecide(row.userId)} />
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
      <ConfirmDialog open={revoke.open} onOpenChange={revoke.onOpenChange} title={t('class.results.revokeTitle')} description={t('class.results.revokeBody')} confirmLabel={t('class.results.revoke')} cancelLabel={t('common.cancel')} onConfirm={revoke.onConfirm} destructive pending={revoke.pending} />
      {sheets}
    </div>
  )
}
