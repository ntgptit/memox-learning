import { ChevronRightIcon, KeyRoundIcon, ShieldIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button, buttonVariants } from '@/components/ui/button'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import { AppLink, ClassTicket, LogoMonogram, ROW_LIST } from '@/shared/ui'

import { classMark } from '../domain/class-mark'

import { AssignmentDateTile, AssignmentDueChip } from './assignment-due'
import { ClassMarkTile } from './class-mark-tile'
import type { MyAssignmentRow, MyClassTicketItem } from './my-classes-view'
import { useDueWords } from './use-due-words'

export type DraftVariant = 'a' | 'b' | 'c' | 'now'

const LIFT = 'min-w-0 rounded-4xl shadow-paper-lift'
const BLOCK = 'dark scheme-stage relative grid grid-cols-fill-content overflow-hidden rounded-4xl bg-stage bg-stage-class text-foreground md:grid-rows-fill-content'
const WORDS = 'relative flex min-w-0 flex-col items-start pt-5 pl-5 md:pt-8 md:pl-10'
const FOOT = 'relative col-span-2 row-start-2 flex min-w-0 flex-col px-5 pt-4 pb-5 md:col-span-1 md:pr-0 md:pb-8 md:pl-10'
const OBJECT = 'relative col-start-2 row-start-1 self-center py-5 pr-5 pl-3 md:row-span-2 md:py-8 md:pr-12 md:pl-6'
const PILL = 'inline-flex w-fit items-center rounded-full border border-border bg-card px-3 py-1 type-label text-muted-foreground'
const ROW = 'flex min-h-20 min-w-0 items-center gap-3.5 rounded-2xl py-3'

function CalendarLeaf({ at }: { at: string | null }) {
  const words = useDueWords()
  const tile = at === null ? null : words.tile(at)
  return (
    <div aria-hidden="true" data-object="" className="scheme-paper flex w-24 flex-col overflow-hidden rounded-3xl bg-object text-object-foreground shadow-paper-lift md:w-40">
      <span className="bg-pillar-class py-1.5 text-center type-label text-pillar-class-foreground md:py-2.5 md:type-item">{tile === null ? '' : tile.month}</span>
      <span className="grid place-items-center py-3 type-score tabular-nums md:py-6">{tile === null ? '?' : tile.day}</span>
    </div>
  )
}

function Stage({ row, todoCount, variant }: { row: MyAssignmentRow; todoCount: number; variant: DraftVariant }) {
  const t = useT()
  const where = row.teacher === null ? row.className : t('class.myClasses.where', { className: row.className, teacher: row.teacher })
  const withFigure = variant !== 'b'
  return (
    <div className={LIFT}>
      <section aria-labelledby="classes-stage-title" data-part="band" className={BLOCK}>
        <LogoMonogram className="absolute -top-21.5 -left-49 size-128 opacity-5 md:-top-72.5 md:-left-100 md:size-275" />
        <div className={WORDS}>
          <p className={PILL}>Bài cần làm trước</p>
          <h2 id="classes-stage-title" data-free-name="" className="mt-3.5 line-clamp-2 type-title">
            {row.title}
          </h2>
          <p className="mt-1 type-meta text-muted-foreground md:type-lead">{where}</p>
          <div className="mt-3">
            <AssignmentDueChip due={row.due} />
          </div>
          {withFigure ? (
            <p className="mt-4 flex flex-wrap items-baseline gap-x-2 md:mt-auto md:gap-x-3 md:pt-4">
              <span className="type-score tabular-nums">{todoCount}</span>
              <span className="type-lead whitespace-nowrap text-muted-foreground">bài cần làm</span>
            </p>
          ) : null}
        </div>
        <div className={OBJECT}>
          {variant === 'b' ? <ClassMarkTile mark={classMark(row.className)} /> : <CalendarLeaf at={row.tileAt} />}
        </div>
        <div className={cn(FOOT, withFigure ? '' : 'md:pt-8')}>
          <AppLink
            to="/exams/$examId"
            params={{ examId: row.examId }}
            search={{ assignment: row.id }}
            data-part="band/btn"
            data-primary-action=""
            className={buttonVariants({ size: 'lg', className: 'w-full md:w-auto md:self-start' })}
          >
            {t('class.mine.start')}
          </AppLink>
        </div>
      </section>
    </div>
  )
}

function SectionHead({ id, title, action }: { id: string; title: string; action?: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <h2 id={id} className="type-heading text-foreground">
        {title}
      </h2>
      {action}
    </div>
  )
}

function AssignmentRowBody({ row, detail }: { row: MyAssignmentRow; detail: string }) {
  return (
    <>
      <AssignmentDateTile at={row.tileAt} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span data-free-name="" className="truncate type-item text-foreground">
          {row.title}
        </span>
        <span className="truncate type-meta text-muted-foreground">{detail}</span>
        <span className="md:hidden">
          <AssignmentDueChip due={row.due} />
        </span>
      </span>
      <span className="hidden shrink-0 md:block">
        <AssignmentDueChip due={row.due} />
      </span>
    </>
  )
}

function Assignments({ rows, title }: { rows: readonly MyAssignmentRow[]; title: string }) {
  const t = useT()
  if (rows.length === 0) return null
  const detail = (row: MyAssignmentRow) => (row.teacher === null ? row.className : t('class.myClasses.where', { className: row.className, teacher: row.teacher }))
  return (
    <section aria-labelledby="classes-draft-todo" className="flex min-w-0 flex-col gap-2">
      <SectionHead id="classes-draft-todo" title={title} />
      <ul className={ROW_LIST}>
        {rows.map((row) => (
          <li key={row.id} className="min-w-0">
            {row.kind === 'todo' ? (
              <AppLink to="/exams/$examId" params={{ examId: row.examId }} search={{ assignment: row.id }} className={ROW}>
                <AssignmentRowBody row={row} detail={detail(row)} />
                <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
              </AppLink>
            ) : (
              <div className={ROW}>
                <AssignmentRowBody row={row} detail={detail(row)} />
                <span aria-hidden="true" className="size-5 shrink-0" />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

function ClassRows({ tickets, columns }: { tickets: readonly MyClassTicketItem[]; columns: boolean }) {
  const t = useT()
  return (
    <ul className={cn(ROW_LIST, columns ? 'md:grid md:grid-cols-2 md:gap-x-10 md:divide-y-0 md:border-b-0 md:*:border-b md:*:border-border' : '')}>
      {tickets.map((ticket) => (
        <li key={ticket.id} className="min-w-0">
          <AppLink to="/classes/$classId" params={{ classId: ticket.id }} aria-label={t('class.myClasses.ticket', { name: ticket.name })} className={ROW}>
            <ClassMarkTile mark={ticket.mark} size="sm" />
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span data-free-name="" className="truncate type-item text-foreground">
                {ticket.name}
              </span>
              <span className="truncate type-meta text-muted-foreground">
                {ticket.next === null ? (ticket.teacher ?? '') : `${ticket.teacher ?? ''}${ticket.teacher === null ? '' : '. '}${t('class.myClasses.assignmentLead')} ${ticket.next.title}`}
              </span>
            </span>
            <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
          </AppLink>
        </li>
      ))}
    </ul>
  )
}

function ClassTickets({ tickets }: { tickets: readonly MyClassTicketItem[] }) {
  const t = useT()
  return (
    <ul className="grid min-w-0 grid-cols-1 gap-x-6 gap-y-2 md:grid-cols-2 lg:grid-cols-3">
      {tickets.map((ticket) => (
        <li key={ticket.id} className="flex min-w-0">
          <AppLink to="/classes/$classId" params={{ classId: ticket.id }} aria-label={t('class.myClasses.ticket', { name: ticket.name })} className="flex min-w-0 flex-1 flex-col rounded-3xl">
            <ClassTicket
              code={ticket.mark}
              name={ticket.name}
              meta={ticket.teacher ?? ''}
              className="flex-1"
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

function Classes({ tickets, variant, onJoin }: { tickets: readonly MyClassTicketItem[]; variant: DraftVariant; onJoin: () => void }) {
  const t = useT()
  const desktop = useFormFactor() === 'desktop'
  const asTickets = variant === 'c' || (variant === 'a' && desktop)
  return (
    <section aria-labelledby="classes-draft-list" className="flex min-w-0 flex-col gap-2">
      <SectionHead
        id="classes-draft-list"
        title={t('class.myClasses.classesTitle')}
        action={
          <Button variant="outline" onClick={onJoin}>
            <KeyRoundIcon data-icon="inline-start" aria-hidden="true" />
            {t('class.join.open')}
          </Button>
        }
      />
      {asTickets ? <ClassTickets tickets={tickets} /> : <ClassRows tickets={tickets} columns={variant === 'b'} />}
    </section>
  )
}

export function MyClassesDraft({ variant, rows, tickets, onJoin }: { variant: DraftVariant; rows: readonly MyAssignmentRow[]; tickets: readonly MyClassTicketItem[]; onJoin: () => void }) {
  const t = useT()
  const first = rows.find((row) => row.kind === 'todo')
  const rest = rows.filter((row) => row !== first)
  const todoCount = rows.filter((row) => row.kind === 'todo').length
  const classes = <Classes tickets={tickets} variant={variant} onJoin={onJoin} />
  const assignments = <Assignments rows={rest} title={first === undefined ? t('class.myClasses.todoTitle') : 'Bài giao khác'} />
  return (
    <div data-launch-state="ready" className="flex flex-1 flex-col bg-background">
      <div className="mx-auto flex w-full max-w-312 min-w-0 flex-col gap-6 px-4 pt-4 pb-14 md:gap-10 md:px-6 md:pt-7 md:pb-16">
        <h1 className="type-display text-foreground max-md:sr-only">{t('class.myClasses.title')}</h1>
        {first === undefined ? null : <Stage row={first} todoCount={todoCount} variant={variant} />}
        {variant === 'c' ? classes : assignments}
        {variant === 'c' ? assignments : classes}
        <p className="flex items-start gap-3 type-meta text-muted-foreground">
          <ShieldIcon aria-hidden="true" className="size-5 shrink-0" />
          <span>{glueLastWord(t('class.myClasses.privacy'))}</span>
        </p>
      </div>
    </div>
  )
}
