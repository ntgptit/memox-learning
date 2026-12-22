import { CheckIcon, ChevronRightIcon, LockIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import { AppLink, MiniSheet, SectionSurface } from '@/shared/ui'

import type { AssignmentMode, GradingPolicy } from '../data/assignment-rpc'
import { classCompletionOf, type RowEnd } from '../domain/my-class-page'
import type { DueOf } from '../domain/my-classes-page'

import { useDueWords } from './use-due-words'

export interface MyClassRowItem {
  id: string
  examId: string
  title: string
  mode: AssignmentMode
  end: RowEnd
  due: DueOf
  attemptsLeft: number | null
  score: string | null
  policy: GradingPolicy
}

export type AssignmentFilter = 'all' | 'todo' | 'done'

const POLICY_LINE = { first: 'class.results.policy.first', highest: 'class.results.policy.highest', latest: 'class.results.policy.latest' } as const
const nth = (base: string, index: number) => (index === 0 ? base : `${base}-${index + 1}`)

function shouldShowFilter(rows: readonly MyClassRowItem[]) {
  const completion = classCompletionOf(rows)
  return rows.length >= 2 && (completion.todoCount > 0 || completion.doneCount > 0) && completion.todoCount < rows.length && completion.doneCount < rows.length
}

function useDetail() {
  const t = useT()
  const words = useDueWords()
  return (row: MyClassRowItem) => {
    if (row.end.kind === 'notOpen') return `${words.chip(row.due)}.`
    const mode = t(row.mode === 'mock' ? 'class.assign.mock' : 'class.assign.practice')
    if (row.end.kind === 'done' && row.score !== null) return t('class.mine.detailScore', { mode, score: row.score })
    const when = words.chip(row.due)
    if (row.end.kind === 'todo' && row.attemptsLeft !== null) return t('class.mine.detailLeft', { mode, when, left: t('class.myClasses.attemptsLeft', { count: row.attemptsLeft }) })
    if (row.end.kind === 'attempts') return t('class.mine.detailPolicy', { mode, when, policy: t(POLICY_LINE[row.policy]) })
    return t('class.mine.detail', { mode, when })
  }
}

function RowEndView({ row, part, filled }: { row: MyClassRowItem; part: string; filled: boolean }) {
  const t = useT()
  const more = (label: string) => (
    <span data-part={`${part}/more`} className="inline-flex min-h-11 items-center gap-1 type-label text-link">
      {label}
      <ChevronRightIcon aria-hidden="true" className="size-4" />
    </span>
  )
  switch (row.end.kind) {
    case 'todo':
      return (
        <>
          <Badge data-part={`${part}/chip`} variant="secondary">{t('class.mine.badge.todo')}</Badge>
          <span data-part={`${part}/btn`} className={buttonVariants({ variant: filled ? 'default' : 'secondary', size: 'sm' })}>
            {t('class.mine.start')}
          </span>
        </>
      )
    case 'attempts':
      return (
        <>
          <Badge data-part={`${part}/chip`} variant="secondary">{t('class.mine.badge.attempts', { count: row.end.count })}</Badge>
          {more(t('class.mine.go.results'))}
        </>
      )
    case 'done':
      return (
        <>
          <Badge data-part={`${part}/chip`} variant="success">
            <CheckIcon data-icon="inline-start" aria-hidden="true" />
            {t('class.mine.badge.done')}
          </Badge>
          {more(t('class.mine.go.review'))}
        </>
      )
    case 'notOpen':
      return (
        <Badge data-part={`${part}/chip`} variant="secondary">
          <LockIcon data-icon="inline-start" aria-hidden="true" />
          {t('class.mine.badge.notOpen')}
        </Badge>
      )
    case 'closed':
      return <Badge data-part={`${part}/chip`} variant="secondary">{t('class.mine.badge.closed')}</Badge>
  }
}

function AssignmentLine({ row, part, filled }: { row: MyClassRowItem; part: string; filled: boolean }) {
  const detail = useDetail()
  const body = (
    <>
      <span data-part={`${part}/rlead`} className="shrink-0">
        <MiniSheet />
      </span>
      <span data-part={`${part}/rb`} className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span data-part={`${part}/rb/tt`} data-free-name="" className="text-pretty type-item text-foreground">{row.title}</span>
        <span data-part={`${part}/rb/st`} className="text-pretty type-meta text-muted-foreground">{detail(row)}</span>
      </span>
      <span data-part={`${part}/end`} className="flex w-full flex-wrap items-center gap-2 pl-14 md:w-auto md:shrink-0 md:gap-3 md:pl-0">
        <RowEndView row={row} part={`${part}/end`} filled={filled} />
      </span>
    </>
  )
  const box = 'flex min-w-0 flex-wrap items-start gap-x-3 gap-y-2.5 py-4 md:flex-nowrap md:items-center md:gap-4 md:py-3.5'
  if (row.end.kind === 'notOpen' || row.end.kind === 'closed') {
    return (
      <li data-part={part} className={box}>
        {body}
      </li>
    )
  }
  return (
    <li className="min-w-0">
      <AppLink
        data-part={part}
        to="/exams/$examId"
        params={{ examId: row.examId }}
        search={{ assignment: row.id }}
        className={cn(box, '-mx-3 rounded-2xl px-3 motion-safe:transition-colors hover:bg-secondary/60 md:-mx-4 md:px-4')}
      >
        {body}
      </AppLink>
    </li>
  )
}

function NextAssignmentSpotlight({ row, part }: { row: MyClassRowItem; part: string }) {
  const t = useT()
  const detail = useDetail()
  return (
    <AppLink
      data-part={part}
      to="/exams/$examId"
      params={{ examId: row.examId }}
      search={{ assignment: row.id }}
      className="@container flex min-w-0 flex-col gap-4 rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest motion-safe:transition motion-safe:duration-200 motion-safe:ease-out hover:border-ring hover:shadow-card-hover motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none md:flex-row md:items-center md:gap-5 md:p-6"
    >
      <span data-part={`${part}/rlead`} className="shrink-0 self-start md:self-center">
        <MiniSheet />
      </span>
      <span data-part={`${part}/rb`} className="flex min-w-0 flex-1 flex-col gap-1">
        <span data-part={`${part}/rb/tt`} data-free-name="" className="text-pretty type-heading text-foreground">{row.title}</span>
        <span data-part={`${part}/rb/st`} className="text-pretty type-meta text-muted-foreground">{detail(row)}</span>
      </span>
      <span data-part={`${part}/end`} className="flex shrink-0 flex-wrap items-center gap-3 self-start md:self-center">
        <Badge data-part={`${part}/end/chip`} variant="accent">{t('class.mine.badge.todo')}</Badge>
        <span data-part={`${part}/end/btn`} className={buttonVariants({ variant: 'default', size: 'lg' })}>
          {t('class.mine.start')}
          <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
        </span>
      </span>
    </AppLink>
  )
}

export function MyClassAssignmentsTray({
  rows,
  summaryText,
  filter,
  onFilterChange,
}: {
  rows: readonly MyClassRowItem[]
  summaryText: string
  filter: AssignmentFilter
  onFilterChange: (next: AssignmentFilter) => void
}) {
  const t = useT()
  const completion = classCompletionOf(rows)
  const showFilter = shouldShowFilter(rows)
  const activeFilter: AssignmentFilter = showFilter ? filter : 'all'
  const progressLabel = t('class.mine.progressCount', { done: completion.doneCount, total: completion.totalCount })
  return (
    <SectionSurface surface="tray" data-part="sh" className="flex flex-col gap-4 rounded-4xl p-5 md:p-6">
      <div className="flex flex-col gap-1">
        <h2 id="my-class-assignments" data-part="sh/h2" className="type-heading text-foreground">{t('class.mine.assignments')}</h2>
        <p data-part="sh/meta" className="type-meta text-muted-foreground">{summaryText}</p>
      </div>
      {rows.length > 0 ? (
        <div className="flex flex-col gap-3 border-t border-border pt-4 md:flex-row md:items-center md:justify-between md:gap-6">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <span className="type-label text-foreground tabular-nums">{progressLabel}</span>
            <Progress value={clampPercent(completion.progressPercent)} size="sm" aria-label={progressLabel} className="max-w-sm" />
          </div>
          {showFilter ? (
            <ToggleGroup
              data-filter-bar=""
              aria-label={t('class.mine.filterLabel')}
              value={[activeFilter]}
              onValueChange={(value: string[]) => {
                const next = value[0]
                if (next === 'all' || next === 'todo' || next === 'done') onFilterChange(next)
              }}
              className="grid w-full grid-cols-3 md:w-auto md:grid-flow-col md:auto-cols-fr large-type:flex large-type:w-auto large-type:flex-wrap"
            >
              <ToggleGroupItem value="all">{t('class.mine.filterAll')}</ToggleGroupItem>
              <ToggleGroupItem value="todo">{t('class.mine.filterTodo')}</ToggleGroupItem>
              <ToggleGroupItem value="done">{t('class.mine.filterDone')}</ToggleGroupItem>
            </ToggleGroup>
          ) : null}
        </div>
      ) : null}
    </SectionSurface>
  )
}

export function MyClassAssignments({
  rows,
  filter,
  onFilterChange,
}: {
  rows: readonly MyClassRowItem[]
  filter: AssignmentFilter
  onFilterChange: (next: AssignmentFilter) => void
}) {
  const t = useT()
  const showFilter = shouldShowFilter(rows)
  const activeFilter: AssignmentFilter = showFilter ? filter : 'all'
  const filtered =
    activeFilter === 'all'
      ? rows
      : activeFilter === 'todo'
        ? rows.filter((row) => row.end.kind === 'todo')
        : rows.filter((row) => row.end.kind === 'done' || row.end.kind === 'attempts')
  const todoRows = filtered.filter((row) => row.end.kind === 'todo')
  const otherRows = filtered.filter((row) => row.end.kind !== 'todo')
  const spotlight = todoRows[0] ?? null
  const extraTodos = todoRows.slice(1)
  return (
    <section aria-labelledby="my-class-assignments" className="flex min-w-0 flex-col gap-6">
      {rows.length === 0 ? (
        <SectionSurface className="rounded-4xl p-5 md:p-6">
          <p className="type-body text-muted-foreground">{t('class.mine.noAssignments')}</p>
        </SectionSurface>
      ) : filtered.length === 0 ? (
        <SectionSurface className="flex flex-col items-start gap-3 rounded-4xl p-5 md:p-6">
          <p className="type-body text-muted-foreground">{t('class.mine.filterEmpty')}</p>
          <Button variant="outline" size="sm" onClick={() => onFilterChange('all')}>
            {t('class.mine.filterReset')}
          </Button>
        </SectionSurface>
      ) : (
        <>
          {spotlight === null ? null : (
            <div className="flex min-w-0 flex-col gap-3">
              <h3 className="type-label text-muted-foreground">{t('class.mine.nextHeading')}</h3>
              <NextAssignmentSpotlight row={spotlight} part="rows/row" />
              {extraTodos.length === 0 ? null : (
                <SectionSurface density="flush" className="rounded-4xl px-5 py-1 md:px-6">
                  <ul className="flex flex-col divide-y divide-border">
                    {extraTodos.map((row, index) => (
                      <AssignmentLine key={row.id} row={row} part={`rows/${nth('row', index + 1)}`} filled={false} />
                    ))}
                  </ul>
                </SectionSurface>
              )}
            </div>
          )}
          {otherRows.length === 0 ? null : (
            <div className="flex min-w-0 flex-col gap-3">
              {spotlight === null ? null : <h3 className="type-label text-muted-foreground">{t('class.mine.otherHeading')}</h3>}
              <SectionSurface density="flush" className="rounded-4xl px-5 py-1 md:px-6">
                <ul data-part="rows" className="flex flex-col divide-y divide-border">
                  {otherRows.map((row, index) => (
                    <AssignmentLine key={row.id} row={row} part={`rows/${nth('row', index + todoRows.length)}`} filled={false} />
                  ))}
                </ul>
              </SectionSurface>
            </div>
          )}
        </>
      )}
    </section>
  )
}
