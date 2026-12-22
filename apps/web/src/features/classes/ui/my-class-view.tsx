import { ChevronLeftIcon, LogOutIcon, RotateCcwIcon, WifiOffIcon } from 'lucide-react'
import { useState } from 'react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Avatar, AvatarFallback, AvatarGroup, AvatarGroupCount } from '@/components/ui/avatar'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { leadingSyllable } from '@/shared/lib/leading-syllable'
import { AppLink, ConfirmDialog, CoverIllustration, EMPTY_STATE_ILLUSTRATION, SectionSurface, StagePageShell } from '@/shared/ui'

import { classCompletionOf, type AssignmentSummary, type ClassmateStrip } from '../domain/my-class-page'

import { ClassMarkTile } from './class-mark-tile'
import { ClassMenu } from './class-menu'
import { CLASS_STAGE_PILL } from './class-stage'
import { MyClassAssignments, MyClassAssignmentsTray, type AssignmentFilter, type MyClassRowItem } from './my-class-assignments'
import { useDueWords } from './use-due-words'

export type { MyClassRowItem }

export type ClassmatesState = { status: 'hidden' } | { status: 'loading' } | { status: 'error'; onRetry: () => void } | { status: 'ready'; strip: ClassmateStrip; names: readonly string[] }

export interface MyClassViewProps {
  status: 'loading' | 'error' | 'offline' | 'notFound' | 'ready'
  onRetry: () => void
  name: string
  mark: string
  illustration: { key: number | null; seed: string }
  teacher: string | null
  joinedOn: string
  rows: readonly MyClassRowItem[]
  summary: AssignmentSummary
  mates: ClassmatesState
  leave: { open: boolean; onOpenChange: (open: boolean) => void; onConfirm: () => void; pending: boolean }
}

const nth = (base: string, index: number) => (index === 0 ? base : `${base}-${index + 1}`)

function MatesStrip({ strip, count }: { strip: ClassmateStrip; count: number }) {
  const t = useT()
  return (
    <div data-part="band/cbanner/cl" className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <AvatarGroup data-part="band/cbanner/cl/avs" aria-hidden="true">
        {strip.letters.map((letter, index) => (
          <Avatar key={index} data-part={`band/cbanner/cl/avs/${nth('av', index)}`}>
            <AvatarFallback>{letter}</AvatarFallback>
          </Avatar>
        ))}
        {strip.more === null ? null : <AvatarGroupCount data-part={`band/cbanner/cl/avs/av-${strip.letters.length + 1}`}>{strip.more}</AvatarGroupCount>}
      </AvatarGroup>
      <span data-part="band/cbanner/cl/meta" className="whitespace-nowrap type-meta text-muted-foreground">{t('class.mine.students', { count })}</span>
    </div>
  )
}

function Classmates({ mates }: { mates: ClassmatesState }) {
  const t = useT()
  const [all, setAll] = useState(false)
  if (mates.status === 'hidden' || mates.status === 'loading') return null
  if (mates.status === 'error') {
    return (
      <SectionSurface as="section" aria-labelledby="my-class-mates" className="flex flex-col gap-3 rounded-4xl p-5 md:p-6">
        <h2 id="my-class-mates" className="type-heading text-foreground">{t('class.mates.titlePlain')}</h2>
        <Alert variant="destructive">
          <AlertTitle>{t('class.teach.errorTitle')}</AlertTitle>
          <AlertAction>
            <Button variant="outline" size="sm" onClick={mates.onRetry}>
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {t('common.retry')}
            </Button>
          </AlertAction>
        </Alert>
      </SectionSurface>
    )
  }
  const shown = all ? mates.names : mates.names.slice(0, 4)
  return (
    <SectionSurface as="section" aria-labelledby="my-class-mates" className="flex flex-col gap-3 rounded-4xl p-5 md:p-6">
      <h2 id="my-class-mates" className="type-heading text-foreground">{t('class.mates.title', { count: mates.names.length })}</h2>
      <ul className="flex flex-wrap items-center gap-2">
        {shown.map((name, index) => (
          <li
            key={`${name}-${index}`}
            className="inline-flex max-w-full min-w-0 items-center gap-2 rounded-full border border-border bg-chip px-3 py-1.5 type-label text-foreground"
          >
            <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center rounded-full bg-pillar-class text-pillar-class-foreground type-meta">
              {leadingSyllable(name)}
            </span>
            <span data-free-name="" className="min-w-0 truncate">
              {name}
            </span>
          </li>
        ))}
        {all || mates.names.length <= 4 ? null : (
          <li>
            <Button variant="link" size="sm" onClick={() => setAll(true)}>
              {t('class.mates.all', { count: mates.names.length })}
            </Button>
          </li>
        )}
      </ul>
    </SectionSurface>
  )
}

function Failed({ status, onRetry }: { status: 'error' | 'offline'; onRetry: () => void }) {
  const t = useT()
  const offline = status === 'offline'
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

function NotFound() {
  const t = useT()
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia>
          <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-MY-CLASS-EMPTY']} seed="ST-C-MY-CLASS-NOT-FOUND" className="size-28" />
        </EmptyMedia>
        <EmptyTitle>{t('class.mine.notFoundTitle')}</EmptyTitle>
        <EmptyDescription>{t('class.mine.notFoundBody')}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <AppLink to="/classes" className={buttonVariants({ variant: 'outline' })}>
          {t('class.myClasses.title')}
        </AppLink>
      </EmptyContent>
    </Empty>
  )
}

export function MyClassView(props: MyClassViewProps) {
  const t = useT()
  const words = useDueWords()
  const [filter, setFilter] = useState<AssignmentFilter>('all')
  const { status, onRetry, name, mark, illustration, teacher, joinedOn, rows, summary, mates, leave } = props
  const completion = classCompletionOf(rows)
  const before = summary.next === null ? null : words.before(summary.next)
  const summaryText = before === null || summary.todo === 0 ? t('class.mine.summaryLine', { total: summary.total, todo: summary.todo }) : t('class.mine.summaryBefore', { total: summary.total, todo: summary.todo, before })
  const back = (
    <AppLink data-part="band/more" to="/classes" className="inline-flex min-h-11 items-center gap-1 self-start type-label text-muted-foreground hover:text-foreground max-md:hidden">
      <ChevronLeftIcon aria-hidden="true" className="size-4" />
      {t('class.myClasses.title')}
    </AppLink>
  )
  if (status !== 'ready') {
    return (
      <StagePageShell
        tone="class"
        launchState={status === 'notFound' ? 'ready' : status === 'offline' ? 'error' : status}
        bandClassName="px-4 pt-4 pb-6 md:px-10 md:pt-7 md:pb-10"
        band={
          <div className="flex flex-col gap-3 md:gap-4">
            {back}
            {status === 'loading' ? (
              <div aria-hidden="true" className="flex items-center gap-4 md:gap-7">
                <Skeleton className="size-16 shrink-0 md:size-20" />
                <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                  <Skeleton className="h-8 w-48 max-w-full" />
                  <Skeleton className="h-5 w-64 max-w-full" />
                </div>
              </div>
            ) : (
              <h1 className="text-balance type-display text-foreground">{t('class.myClasses.title')}</h1>
            )}
          </div>
        }
        bodyClassName="gap-6 pt-6 md:gap-8 md:pt-8"
      >
        {status === 'loading' ? (
          <SectionSurface aria-busy="true" className="flex flex-col gap-4 rounded-4xl p-6">
            <p role="status" aria-label={t('common.loading')} className="sr-only type-meta">
              {t('common.loading')}
            </p>
            <Skeleton className="h-28" />
            <Skeleton className="h-18" />
            <Skeleton className="h-18" />
          </SectionSurface>
        ) : status === 'notFound' ? (
          <SectionSurface className="rounded-4xl p-6">
            <NotFound />
          </SectionSurface>
        ) : (
          <SectionSurface className="rounded-4xl p-6">
            <Failed status={status} onRetry={onRetry} />
          </SectionSurface>
        )}
      </StagePageShell>
    )
  }
  const showMetaRow = completion.totalCount > 0 || (mates.status === 'ready' && mates.names.length > 0)
  return (
    <>
      <StagePageShell
        tone="class"
        launchState="ready"
        bandClassName="px-4 pt-4 pb-10 md:px-10 md:pt-7 md:pb-14"
        band={
          <section aria-labelledby="my-class-title" className="flex flex-col gap-3 md:gap-4">
            {back}
            <div data-part="band/cbanner" className="flex flex-col gap-4">
              <div className="flex items-start gap-4 md:items-center md:gap-7">
                <ClassMarkTile part="band/cbanner/cmono" mark={mark} illustration={illustration} />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <h1
                    id="my-class-title"
                    data-part="band/cbanner/h1"
                    data-free-name=""
                    aria-label={name}
                    className="text-balance type-display text-foreground"
                  >
                    {glueLastWord(name)}
                  </h1>
                  <p data-part="band/cbanner/lead" className="type-lead text-muted-foreground">
                    {teacher === null ? t('class.mine.leadNoTeacher', { date: joinedOn }) : t('class.mine.lead', { name: teacher, date: joinedOn })}
                  </p>
                </div>
                <ClassMenu part="band/cbanner/rbtn" label={t('class.mine.menu')} entries={[{ icon: LogOutIcon, label: t('class.mine.leave'), onSelect: () => leave.onOpenChange(true), destructive: true }]} />
              </div>
              {showMetaRow ? (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-3 md:pt-4">
                  {completion.totalCount > 0 ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={CLASS_STAGE_PILL}>{t('class.mine.heroTotal', { count: completion.totalCount })}</span>
                      {completion.todoCount > 0 ? (
                        <span className={CLASS_STAGE_PILL}>{t('class.mine.heroTodo', { count: completion.todoCount })}</span>
                      ) : completion.doneCount > 0 ? (
                        <span className={CLASS_STAGE_PILL}>{t('class.mine.heroAllDone')}</span>
                      ) : null}
                    </div>
                  ) : null}
                  {mates.status === 'ready' && mates.names.length > 0 ? <MatesStrip strip={mates.strip} count={mates.names.length} /> : null}
                </div>
              ) : null}
            </div>
          </section>
        }
        tray={<MyClassAssignmentsTray rows={rows} summaryText={summaryText} filter={filter} onFilterChange={setFilter} />}
        bodyClassName="gap-6 pt-6 md:gap-8 md:pt-8"
      >
        <MyClassAssignments rows={rows} filter={filter} onFilterChange={setFilter} />
        <Classmates mates={mates} />
      </StagePageShell>
      <ConfirmDialog
        open={leave.open}
        onOpenChange={leave.onOpenChange}
        title={t('class.mine.leaveTitle', { name })}
        description={t('class.mine.leaveBody')}
        confirmLabel={t('class.mine.leave')}
        cancelLabel={t('common.cancel')}
        onConfirm={leave.onConfirm}
        destructive
        pending={leave.pending}
      />
    </>
  )
}
