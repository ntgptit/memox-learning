import { ChevronRightIcon, KeyRoundIcon, ShieldIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useFormFactor } from '@/shared/hooks/use-form-factor'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { cn } from '@/shared/lib/utils'
import { AppLink, ClassTicket, HUB_STAGE_ACTION, ROW_LIST, StageNotice } from '@/shared/ui'

import { AssignmentDateTile, AssignmentDueChip } from './assignment-due'
import { ClassMarkTile } from './class-mark-tile'
import { MyClassesHubStage, MyClassesHubStageSkeleton } from './my-classes-hub-stage'
import type { MyAssignmentRow, MyClassesStage, MyClassTicketItem } from './my-classes-types'
import { useAssignmentDetail } from './use-assignment-detail'

export interface MyClassesViewProps {
  status: 'loading' | 'error' | 'offline' | 'ready'
  stage: MyClassesStage
  rows: readonly MyAssignmentRow[]
  tickets: readonly MyClassTicketItem[]
  onRetry: () => void
  onJoin: () => void
  dialog: ReactNode
}

const nth = (base: string, index: number) => (index === 0 ? base : `${base}-${index + 1}`)
const ROW = 'flex min-h-20 min-w-0 items-center gap-3.5 rounded-2xl py-3'
const SECTION = 'flex min-w-0 flex-col gap-2'
const SECTION_HEAD = 'flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-2'

function JoinButton({ filled = false, onJoin }: { filled?: boolean; onJoin: () => void }) {
  const t = useT()
  const look = filled ? ({ variant: 'default', size: 'lg', 'data-part': 'band/btn', 'data-primary-action': '', className: HUB_STAGE_ACTION } as const) : ({ variant: 'outline' } as const)
  return (
    <Button {...look} onClick={onJoin}>
      <KeyRoundIcon data-icon="inline-start" aria-hidden="true" />
      {t('class.join.open')}
    </Button>
  )
}

function AssignmentRow({ row, part }: { row: MyAssignmentRow; part: string }) {
  const detail = useAssignmentDetail()
  const body = (
    <>
      <span data-part={`${part}/rlead`} className="shrink-0">
        <AssignmentDateTile part={`${part}/rlead/dt`} at={row.tileAt} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5 md:flex-row md:items-center md:gap-4">
        <span data-part={`${part}/rb`} className="flex min-w-0 flex-1 flex-col gap-1">
          <span data-part={`${part}/rb/tt`} data-free-name="" className="line-clamp-2 type-item text-foreground md:line-clamp-1">
            {row.title}
          </span>{' '}
          <span data-part={`${part}/rb/st`} className="truncate type-meta text-muted-foreground">
            {detail(row)}
          </span>
        </span>{' '}
        <span data-part={`${part}/end`} className="flex shrink-0 self-start md:self-auto">
          <AssignmentDueChip part={`${part}/end/chip`} due={row.due} />
        </span>
      </span>
    </>
  )
  if (row.kind === 'notOpen') {
    return (
      <li data-part={part} className={ROW}>
        {body}
        <span aria-hidden="true" className="size-5 shrink-0" />
      </li>
    )
  }
  return (
    <li className="min-w-0">
      <AppLink data-part={part} to="/exams/$examId" params={{ examId: row.examId }} search={{ assignment: row.id }} className={ROW}>
        {body}
        <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
      </AppLink>
    </li>
  )
}

function OtherAssignments({ rows, title }: { rows: readonly MyAssignmentRow[]; title: string }) {
  if (rows.length === 0) return null
  return (
    <section data-part="sec" aria-labelledby="my-classes-other" className={SECTION}>
      <div data-part="sec/sh" className={SECTION_HEAD}>
        <h2 id="my-classes-other" data-part="sec/sh/h2" className="type-heading text-foreground">
          {title}
        </h2>
      </div>
      <ul data-part="sec/rows" className={ROW_LIST}>
        {rows.map((row, index) => (
          <AssignmentRow key={row.id} row={row} part={`sec/rows/${nth('row', index)}`} />
        ))}
      </ul>
    </section>
  )
}

function ClassRows({ tickets }: { tickets: readonly MyClassTicketItem[] }) {
  const t = useT()
  return (
    <ul data-part="sec-2/rows" className={ROW_LIST}>
      {tickets.map((ticket, index) => (
        <li key={ticket.id} className="min-w-0">
          <AppLink
            to="/classes/$classId"
            params={{ classId: ticket.id }}
            aria-label={t('class.myClasses.ticket', { name: ticket.name })}
            data-part={`sec-2/rows/${nth('row', index)}`}
            className={ROW}
          >
            <ClassMarkTile mark={ticket.mark} size="sm" />
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span data-free-name="" className="line-clamp-2 type-item text-foreground">
                {ticket.name}
              </span>
              {ticket.teacher === null ? null : <span className="truncate type-meta text-muted-foreground">{ticket.teacher}</span>}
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
    <ul data-part="sec-2/g2" className="grid min-w-0 grid-cols-1 gap-x-6 gap-y-2 md:grid-cols-2 lg:grid-cols-3 large-type:md:grid-cols-1 large-type:lg:grid-cols-2">
      {tickets.map((ticket, index) => (
        <li key={ticket.id} className="flex min-w-0">
          <AppLink
            to="/classes/$classId"
            params={{ classId: ticket.id }}
            aria-label={t('class.myClasses.ticket', { name: ticket.name })}
            data-part={`sec-2/g2/${nth('tk', index)}`}
            className="flex h-full min-w-0 flex-1 flex-col rounded-3xl"
          >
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

function ClassesSection({ tickets, asTickets, onJoin }: { tickets: readonly MyClassTicketItem[]; asTickets: boolean; onJoin: () => void }) {
  const t = useT()
  return (
    <section data-part="sec-2" aria-labelledby="my-classes-list" className={SECTION}>
      <div data-part="sec-2/sh" className={SECTION_HEAD}>
        <h2 id="my-classes-list" data-part="sec-2/sh/h2" className="type-heading text-foreground">
          {t('class.myClasses.classesTitle')}
        </h2>
        <JoinButton onJoin={onJoin} />
      </div>
      {asTickets ? <ClassTickets tickets={tickets} /> : <ClassRows tickets={tickets} />}
    </section>
  )
}

function Loading() {
  return (
    <>
      <MyClassesHubStageSkeleton />
      <div aria-hidden="true" className="flex flex-col gap-3">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
    </>
  )
}

function Failed({ offline, onRetry, onJoin }: { offline: boolean; onRetry: () => void; onJoin: () => void }) {
  const t = useT()
  return (
    <>
      <StageNotice
        kind={offline ? 'offline' : 'error'}
        tone="class"
        title={t(offline ? 'class.myClasses.offlineTitle' : 'class.teach.errorTitle')}
        body={t(offline ? 'class.myClasses.offlineBody' : 'class.teach.errorBody')}
        onRetry={onRetry}
      />
      <div>
        <JoinButton onJoin={onJoin} />
      </div>
    </>
  )
}

function PrivacyTip() {
  const t = useT()
  return (
    <p data-part="tip" className="flex items-start gap-3 type-meta text-muted-foreground">
      <ShieldIcon aria-hidden="true" className="size-5 shrink-0" />
      <span>{glueLastWord(t('class.myClasses.privacy'))}</span>
    </p>
  )
}

function NoClass({ onJoin }: { onJoin: () => void }) {
  const t = useT()
  return (
    <>
      <StageNotice tone="class" title={t('class.myClasses.emptyTitle')} body={t('class.myClasses.emptyBody')} illustration="ST-C-MY-CLASSES-EMPTY" action={<JoinButton filled onJoin={onJoin} />} />
      <PrivacyTip />
    </>
  )
}

function Loaded({ stage, rows, tickets, asTickets, onJoin }: Pick<MyClassesViewProps, 'stage' | 'rows' | 'tickets' | 'onJoin'> & { asTickets: boolean }) {
  const t = useT()
  return (
    <>
      <MyClassesHubStage stage={stage} />
      <OtherAssignments rows={rows} title={t(stage.kind === 'todo' ? 'class.myClasses.otherTitle' : 'class.myClasses.notOpenTitle')} />
      <ClassesSection tickets={tickets} asTickets={asTickets} onJoin={onJoin} />
      <PrivacyTip />
    </>
  )
}

function pageContent({ status, stage, rows, tickets, onRetry, onJoin }: MyClassesViewProps, desktop: boolean): ReactNode {
  if (status === 'loading') return <Loading />
  if (status !== 'ready') return <Failed offline={status === 'offline'} onRetry={onRetry} onJoin={onJoin} />
  if (tickets.length === 0) return <NoClass onJoin={onJoin} />
  return <Loaded stage={stage} rows={rows} tickets={tickets} asTickets={desktop} onJoin={onJoin} />
}

export function MyClassesView(props: MyClassesViewProps) {
  const t = useT()
  const desktop = useFormFactor() === 'desktop'
  return (
    <>
      <div data-launch-state={props.status === 'offline' ? 'error' : props.status} className="flex flex-1 flex-col bg-background">
        <div className="mx-auto flex w-full max-w-312 min-w-0 flex-col gap-6 px-4 pt-4 pb-14 md:gap-10 md:px-6 md:pt-7 md:pb-16">
          <h1 data-part="ph/h1" className={cn('type-display text-foreground', !desktop && 'sr-only')}>
            {t('class.myClasses.title')}
          </h1>
          {pageContent(props, desktop)}
        </div>
      </div>
      {props.dialog}
    </>
  )
}
