import { KeyRoundIcon, RotateCcwIcon, ShieldIcon, WifiOffIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, ClassTicket, CoverIllustration, EMPTY_STATE_ILLUSTRATION } from '@/shared/ui'

import type { AssignmentMode } from '../data/assignment-rpc'
import type { DueOf } from '../domain/my-classes-page'

import { AssignmentDateTile, AssignmentDueChip } from './assignment-due'
import { MyClassesHero } from './my-classes-hero'

export interface MyAssignmentRow {
  id: string
  examId: string
  title: string
  className: string
  teacher: string | null
  mode: AssignmentMode
  attemptsLeft: number | null
  kind: 'todo' | 'notOpen'
  due: DueOf
  tileAt: string | null
}

export interface MyClassTicketItem {
  id: string
  name: string
  teacher: string | null
  mark: string
  next: { title: string; due: DueOf } | null
}

export interface MyClassesViewProps {
  status: 'loading' | 'error' | 'offline' | 'ready'
  rows: readonly MyAssignmentRow[]
  tickets: readonly MyClassTicketItem[]
  onRetry: () => void
  onJoin: () => void
  dialog: ReactNode
}

const nth = (base: string, index: number) => (index === 0 ? base : `${base}-${index + 1}`)
const ROW_BASE = 'flex min-w-0 flex-wrap items-start gap-x-3 gap-y-3 md:flex-nowrap md:items-center md:gap-4'

function useRowDetail() {
  const t = useT()
  return (row: MyAssignmentRow) => {
    const where = row.teacher === null ? row.className : t('class.myClasses.where', { className: row.className, teacher: row.teacher })
    if (row.kind === 'notOpen') return `${where}.`
    const mode = t(row.mode === 'mock' ? 'class.assign.mock' : 'class.assign.practice')
    if (row.attemptsLeft === null) return t('class.myClasses.detail', { where, mode })
    return t('class.myClasses.detailLeft', { where, mode, left: t('class.myClasses.attemptsLeft', { count: row.attemptsLeft }) })
  }
}

function AssignmentRow({ row, part, filled }: { row: MyAssignmentRow; part: string; filled: boolean }) {
  const t = useT()
  const detail = useRowDetail()
  const body = (
    <>
      <span data-part={`${part}/rlead`} className="shrink-0">
        <AssignmentDateTile part={`${part}/rlead/dt`} at={row.tileAt} />
      </span>
      <span data-part={`${part}/rb`} className="flex min-w-0 flex-1 flex-col gap-1">
        <span data-part={`${part}/rb/tt`} data-free-name="" className="text-pretty type-item text-foreground">
          {row.title}
        </span>
        <span data-part={`${part}/rb/st`} className="text-pretty type-meta text-muted-foreground">
          {detail(row)}
        </span>
      </span>
      <span data-part={`${part}/end`} className="flex w-full flex-wrap items-center gap-2 pl-16 md:w-auto md:shrink-0 md:gap-3 md:pl-0">
        <AssignmentDueChip part={`${part}/end/chip`} due={row.due} />
        {row.kind === 'todo' ? (
          <span data-part={`${part}/end/btn`} className={buttonVariants({ variant: filled ? 'default' : 'secondary', size: 'sm' })}>
            {t('class.mine.start')}
          </span>
        ) : null}
      </span>
    </>
  )
  if (row.kind === 'notOpen') {
    return (
      <li data-part={part} className={cn(ROW_BASE, 'py-4 last:pb-1')}>
        {body}
      </li>
    )
  }
  return (
    <li className="min-w-0 py-1 last:pb-0">
      <AppLink
        data-part={part}
        to="/exams/$examId"
        params={{ examId: row.examId }}
        search={{ assignment: row.id }}
        className={cn(ROW_BASE, '-mx-3 rounded-2xl px-3 py-3 transition-colors hover:bg-accent/50 motion-reduce:transition-none')}
      >
        {body}
      </AppLink>
    </li>
  )
}

function AssignmentsCard({ rows, firstTodo }: { rows: readonly MyAssignmentRow[]; firstTodo: number }) {
  const t = useT()
  return (
    <section
      data-part="sec"
      aria-labelledby="my-classes-todo"
      className="flex flex-col gap-4 rounded-3xl border border-border bg-surface-raised px-5 py-5 shadow-popover-elevated md:rounded-4xl md:px-7 md:py-6"
    >
      <div data-part="sec/sh" className="flex flex-col gap-1">
        <h2 id="my-classes-todo" data-part="sec/sh/h2" className="type-heading text-foreground">
          {t('class.myClasses.todoTitle')}
        </h2>
        <p data-part="sec/sh/meta" className="type-meta text-muted-foreground">
          {t('class.myClasses.todoHint')}
        </p>
      </div>
      {rows.length === 0 ? (
        <p className="border-t border-border pt-4 type-body text-muted-foreground">{t('class.myClasses.todoNone')}</p>
      ) : (
        <ul data-part="sec/rows" className="flex flex-col divide-y divide-border border-t border-border">
          {rows.map((row, index) => (
            <AssignmentRow key={row.id} row={row} part={`sec/rows/${nth('row', index)}`} filled={index === firstTodo} />
          ))}
        </ul>
      )}
    </section>
  )
}

function Tickets({ tickets }: { tickets: readonly MyClassTicketItem[] }) {
  const t = useT()
  return (
    <ul data-part="sec-2/g2" className="grid gap-4 md:gap-6 lg:grid-cols-2 lg:*:last:odd:col-span-2 large-type:lg:grid-cols-1 large-type:lg:*:last:odd:col-span-1">
      {tickets.map((ticket, index) => (
        <li key={ticket.id} className="min-w-0">
          <AppLink
            to="/classes/$classId"
            params={{ classId: ticket.id }}
            aria-label={t('class.myClasses.ticket', { name: ticket.name })}
            data-part={`sec-2/g2/${nth('tk', index)}`}
            className="block h-full rounded-3xl"
          >
            <ClassTicket
              code={ticket.mark}
              name={ticket.name}
              meta={ticket.teacher ?? ''}
              task={
                ticket.next === null ? undefined : (
                  <>
                    <span className="min-w-0 text-pretty">
                      {t('class.myClasses.assignmentLead')} <span className="type-label text-object-foreground">{ticket.next.title}</span>
                    </span>
                    <AssignmentDueChip due={ticket.next.due} withDate />
                  </>
                )
              }
            />
          </AppLink>
        </li>
      ))}
    </ul>
  )
}

function Loading() {
  const t = useT()
  return (
    <div role="status" aria-busy="true" aria-label={t('common.loading')} className="flex flex-col gap-6 rounded-3xl border border-border bg-surface-raised p-5 shadow-card-rest md:rounded-4xl md:p-7">
      <Skeleton className="h-20" />
      <Skeleton className="h-20" />
      <Skeleton className="h-44" />
    </div>
  )
}

function Failed({ offline, onRetry }: { offline: boolean; onRetry: () => void }) {
  const t = useT()
  return (
    <Alert variant={offline ? 'default' : 'destructive'}>
      {offline ? <WifiOffIcon aria-hidden="true" /> : null}
      <AlertTitle>{t(offline ? 'class.myClasses.offlineTitle' : 'class.teach.errorTitle')}</AlertTitle>
      <AlertDescription>{t(offline ? 'class.myClasses.offlineBody' : 'class.teach.errorBody')}</AlertDescription>
      <AlertAction>
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
          {t('common.retry')}
        </Button>
      </AlertAction>
    </Alert>
  )
}

function NoClass({ onJoin }: { onJoin: () => void }) {
  const t = useT()
  return (
    <div className="rounded-4xl border border-border bg-surface-raised p-6 shadow-card-rest md:p-10">
      <Empty className="py-2 md:p-0">
        <EmptyHeader>
          <EmptyMedia>
            <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-MY-CLASSES-EMPTY']} seed="ST-C-MY-CLASSES-EMPTY" className="size-28" />
          </EmptyMedia>
          <EmptyTitle>{t('class.myClasses.emptyTitle')}</EmptyTitle>
          <EmptyDescription>{t('class.myClasses.emptyBody')}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button size="lg" onClick={onJoin}>
            <KeyRoundIcon data-icon="inline-start" aria-hidden="true" />
            {t('class.join.open')}
          </Button>
        </EmptyContent>
      </Empty>
    </div>
  )
}

export function MyClassesView({ status, rows, tickets, onRetry, onJoin, dialog }: MyClassesViewProps) {
  const t = useT()
  const empty = status === 'ready' && tickets.length === 0
  const loaded = status === 'ready' && !empty
  const firstTodo = rows.findIndex((row) => row.kind === 'todo')
  const todoCount = rows.filter((row) => row.kind === 'todo').length
  const joinFilled = status === 'ready' && firstTodo === -1
  return (
    <div data-launch-state={status === 'offline' ? 'error' : status} className="relative isolate flex flex-1 flex-col bg-surface-tint">
      <MyClassesHero
        loaded={loaded}
        empty={empty}
        joinFilled={joinFilled}
        classCount={tickets.length}
        todoCount={todoCount}
        onJoin={onJoin}
        tray={loaded ? <AssignmentsCard rows={rows} firstTodo={firstTodo} /> : null}
      />
      <div className="mx-auto flex w-full max-w-312 flex-col gap-10 px-4 pt-10 pb-12 md:gap-12 md:px-6 md:pt-12 md:pb-16">
        {status === 'loading' ? <Loading /> : null}
        {status === 'error' || status === 'offline' ? <Failed offline={status === 'offline'} onRetry={onRetry} /> : null}
        {empty ? <NoClass onJoin={onJoin} /> : null}
        {loaded ? (
          <>
            <section data-part="sec-2" aria-labelledby="my-classes-list" className="flex flex-col gap-4">
              <div data-part="sec-2/sh">
                <h2 id="my-classes-list" data-part="sec-2/sh/h2" className="type-heading text-foreground">
                  {t('class.myClasses.classesTitle')}
                </h2>
              </div>
              <Tickets tickets={tickets} />
            </section>
            <p data-part="tip" className="flex items-start gap-3 rounded-2xl border border-pillar-class-foreground/15 bg-pillar-class px-4 py-4 type-meta text-pillar-class-foreground">
              <ShieldIcon aria-hidden="true" className="size-5 shrink-0" />
              {t('class.myClasses.privacy')}
            </p>
          </>
        ) : null}
      </div>
      {dialog}
    </div>
  )
}
