import { ChevronDownIcon, ChevronRightIcon, LockIcon, PlusIcon, RotateCcwIcon, SearchIcon, XIcon } from 'lucide-react'
import { useState, type CSSProperties } from 'react'

import { Alert, AlertAction, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, MiniSheet, SectionSurface } from '@/shared/ui'

import type { TeachAssignmentRow } from './teach-class-types'
import { useDueWords } from './use-due-words'

type AssignmentStatusFilter = 'all' | 'open' | 'pending'

const nth = (base: string, index: number) => (index === 0 ? base : `${base}-${index + 1}`)

function normalizeSearch(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim()
}

function fillStyle(done: number, total: number): CSSProperties {
  const share = total <= 0 ? 0 : Math.min(1, Math.max(0, done / total))
  return { '--fill': `${Math.round(share * 1000) / 10}%` } as CSSProperties
}

function useLine() {
  const t = useT()
  const words = useDueWords()
  return (row: TeachAssignmentRow) => {
    if (row.kind === 'scheduled') return `${words.chip(row.due)}.`
    if (row.kind === 'closed' || row.kind === 'revoked') return t('class.assignments.lineClosed', { done: row.done })
    return t('class.assignments.line', { when: words.chip(row.due), done: row.done, pending: row.pending, left: row.left })
  }
}

function AssignmentLine({ row, part, classId }: { row: TeachAssignmentRow; part: string; classId: string }) {
  const t = useT()
  const line = useLine()
  const total = row.done + row.left
  const showMeter = row.kind === 'open' && total > 0
  const box = 'flex min-w-0 flex-wrap items-start gap-x-3 gap-y-2 rounded-2xl py-4 motion-safe:transition-colors hover:bg-muted/60'
  return (
    <li className="min-w-0">
      <AppLink data-part={part} to="/teach/classes/$classId/assignments/$assignmentId" params={{ classId, assignmentId: row.id }} className={box}>
        <span data-part={`${part}/rlead`} className="shrink-0">
          <MiniSheet />
        </span>
        <span data-part={`${part}/rb`} className="flex min-w-0 flex-1 flex-col gap-1">
          <span data-part={`${part}/rb/tt`} className="text-pretty type-item text-foreground">{row.title}</span>
          <span data-part={`${part}/rb/st`} className="text-pretty type-meta text-muted-foreground tabular-nums">{line(row)}</span>
          {showMeter ? (
            <span className="mt-1 flex flex-wrap items-center gap-3">
              <span aria-hidden="true" className="relative block h-2 w-full max-w-44 overflow-hidden rounded-full bg-rail">
                {row.done <= 0 ? null : <span style={fillStyle(row.done, total)} className="absolute inset-y-0 left-0 w-(--fill) rounded-full bg-rail-fill" />}
              </span>
              <span className="type-meta text-muted-foreground tabular-nums">{t('class.assignments.completion', { done: row.done, total })}</span>
            </span>
          ) : null}
        </span>
        <span data-part={`${part}/end`} className="flex w-full flex-wrap items-center gap-2 pl-14">
          {row.kind === 'scheduled' ? (
            <Badge variant="secondary">
              <LockIcon data-icon="inline-start" aria-hidden="true" />
              {t('class.mine.badge.notOpen')}
            </Badge>
          ) : null}
          {row.pending > 0 ? <Badge variant="accent">{t('class.assignments.pending', { count: row.pending })}</Badge> : null}
          <span className="inline-flex min-h-11 items-center gap-1 type-label text-link">
            {t('class.mine.go.results')}
            <ChevronRightIcon aria-hidden="true" className="size-4" />
          </span>
        </span>
      </AppLink>
    </li>
  )
}

export function SectionError({ title, onRetry }: { title: string; onRetry: () => void }) {
  const t = useT()
  return (
    <Alert variant="destructive">
      <AlertTitle>{title}</AlertTitle>
      <AlertAction>
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
          {t('common.retry')}
        </Button>
      </AlertAction>
    </Alert>
  )
}

export function TeachClassAssignments({
  assignments,
  archived,
  onAssign,
  classId,
  className,
}: {
  assignments: { status: 'loading' | 'error' | 'ready'; rows: readonly TeachAssignmentRow[]; onRetry: () => void }
  archived: boolean
  onAssign: () => void
  classId: string
  className?: string
}) {
  const t = useT()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<AssignmentStatusFilter>('all')
  const shown = assignments.rows.filter((row) => row.kind !== 'revoked')
  const revoked = assignments.rows.filter((row) => row.kind === 'revoked')
  const showTools = assignments.status === 'ready' && shown.length >= 2
  const hasPending = shown.some((row) => row.pending > 0)
  const activeFilter: AssignmentStatusFilter = !showTools || (filter === 'pending' && !hasPending) ? 'all' : filter
  const normalizedQuery = showTools ? normalizeSearch(query) : ''
  const filtered = shown.filter((row) => {
    if (activeFilter === 'open' && row.kind !== 'open') return false
    if (activeFilter === 'pending' && row.pending <= 0) return false
    if (normalizedQuery === '') return true
    return normalizeSearch(row.title).includes(normalizedQuery)
  })
  return (
    <SectionSurface as="section" aria-labelledby="teach-class-assignments" className={cn('p-5 md:p-6', className)}>
      <div className="flex min-w-0 flex-col gap-4">
        <div data-part="sec/sh" className="flex items-center justify-between gap-4">
        <h2 id="teach-class-assignments" data-part="sec/sh/h2" className="type-heading text-foreground">{t('class.assignments.title')}</h2>
        {archived ? null : (
          <Button data-part="sec/sh/btn" onClick={onAssign}>
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            {t('class.assign.open')}
          </Button>
        )}
      </div>
      {showTools ? (
        <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div role="search" className="w-full sm:max-w-xs sm:flex-1">
            <InputGroup size="compact">
              <InputGroupAddon>
                <SearchIcon aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                type="text"
                enterKeyHint="search"
                aria-label={t('class.detail.searchAssignmentsLabel')}
                placeholder={t('class.detail.searchAssignments')}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {query === '' ? null : (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton size="icon-sm" aria-label={t('common.table.clearSearch')} onClick={() => setQuery('')}>
                    <XIcon aria-hidden="true" />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
          </div>
          <div data-filter-bar="">
            <ToggleGroup
              aria-label={t('class.detail.assignmentsFilterLabel')}
              value={[activeFilter]}
              onValueChange={(value: string[]) => {
                const next = value[0]
                if (next === 'all' || next === 'open' || next === 'pending') setFilter(next)
              }}
              className="flex-wrap"
            >
              <ToggleGroupItem value="all">{t('class.mine.filterAll')}</ToggleGroupItem>
              <ToggleGroupItem value="open">{t('class.detail.assignmentsOpen')}</ToggleGroupItem>
              {hasPending ? <ToggleGroupItem value="pending">{t('class.detail.assignmentsPending')}</ToggleGroupItem> : null}
            </ToggleGroup>
          </div>
        </div>
      ) : null}
      {assignments.status === 'loading' ? (
        <Skeleton className="h-18" />
      ) : assignments.status === 'error' ? (
        <SectionError title={t('class.assignments.errorTitle')} onRetry={assignments.onRetry} />
      ) : shown.length === 0 ? (
        <p className="border-t border-border pt-4 type-body text-muted-foreground">{t('class.assignments.empty')}</p>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-start gap-3 border-t border-border pt-4">
          <p className="type-body text-muted-foreground">{t('class.detail.noMatchAssignments')}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setQuery('')
              setFilter('all')
            }}
          >
            {t('class.mine.filterReset')}
          </Button>
        </div>
      ) : (
        <ul data-part="sec/rows" aria-label={t('class.assignments.listLabel')} className="flex flex-col divide-y divide-border border-t border-border">
          {filtered.map((row, index) => (
            <AssignmentLine key={row.id} row={row} part={`sec/rows/${nth('row', index)}`} classId={classId} />
          ))}
        </ul>
      )}
      {revoked.length === 0 ? null : (
        <Collapsible>
          <CollapsibleTrigger className="group flex min-h-11 items-center gap-2">
            <span className="type-label text-muted-foreground">{t('class.assignments.revoked', { count: revoked.length })}</span>
            <ChevronDownIcon aria-hidden="true" className="size-4 text-muted-foreground group-data-panel-open:rotate-180 motion-safe:transition-transform" />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul aria-label={t('class.assignments.revokedLabel')} className="flex flex-col divide-y divide-border border-t border-border">
              {revoked.map((row, index) => (
                <AssignmentLine key={row.id} row={row} part={`rev/${nth('row', index)}`} classId={classId} />
              ))}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      )}
      </div>
    </SectionSurface>
  )
}
