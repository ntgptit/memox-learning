import { ChevronRightIcon, FileTextIcon } from 'lucide-react'
import { useState } from 'react'

import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, MiniTrophy } from '@/shared/ui'

import type { ExamFormat } from '../data/exam-catalogue'
import type { MyRemediation } from '../data/exam-class-heatmap'
import type { ExamTargetInput } from '../data/exam-mistake-store'
import type { Skill } from '../domain/exam-model'
import type { ExamReadiness, ExamTarget } from '../domain/readiness'

import { EXAM_ROW_LINK, ExamGroupHeading, ExamLoadError, ExamRows, ExamRowsSkeleton, GROUP_LINK } from './exam-blocks'
import { ExamFormatCard } from './exam-format-card'
import { ExamHubQuickCards } from './exam-hub-quick-cards'
import { ExamListRow, type ExamListItem } from './exam-list-row'
import { ExamReadinessCard } from './exam-readiness-card'
import { ExamTargetDialog } from './exam-target-dialog'
import { OpenAttemptRowContent, type OpenAttemptItem } from './open-attempt-row'
import { nth } from './use-part-names'

const COLUMN = 'mx-auto w-full max-w-312 md:px-6'
const STAGE = 'dark scheme-stage overflow-x-clip bg-stage bg-stage-exam rounded-b-4xl text-foreground shadow-paper-lift md:rounded-4xl'
const FLOAT_TRAY = 'relative mx-4 -mt-6 md:mx-10 md:-mt-10'

const HINT = {
  test: { plain: 'exam.hub.tests.hint', more: 'exam.hub.tests.hintMore' },
  practice: { plain: 'exam.hub.practice.hint', more: 'exam.hub.practice.hintMore' },
} as const

export interface ExamHubGroup {
  items: readonly ExamListItem[]
  allItems?: readonly ExamListItem[]
  hidden: number
  moreFormatId: string | null
}

export interface ExamHubViewProps {
  status: 'loading' | 'error' | 'ready'
  online: boolean
  onRetry: () => void
  formats: readonly ExamFormat[]
  open: readonly OpenAttemptItem[]
  openTotal: number
  tests: ExamHubGroup
  practices: ExamHubGroup
  closedCount: number
  mistakeSummary?: { dueCount: number; total: number }
  remediations?: readonly MyRemediation[]
  readinessFormat?: ExamFormat | null
  readinessTarget?: ExamTarget | null
  targets?: readonly ExamTarget[]
  scaleLevels?: Readonly<Record<string, readonly number[]>>
  readiness?: ExamReadiness | null
  onSaveTarget?: (input: ExamTargetInput) => Promise<unknown>
  onClearTarget?: (targetId: string) => Promise<void>
}

const SKILL_TABS: readonly Skill[] = ['listening', 'reading']

function ExamGroup({ id, kind, group, index }: { id: string; kind: 'test' | 'practice'; group: ExamHubGroup; index: number }) {
  const t = useT()
  const [skill, setSkill] = useState<'all' | Skill>('all')
  if (group.items.length === 0) return null
  const pool = group.allItems ?? group.items
  const availableSkills = kind === 'test' ? SKILL_TABS.filter((each) => pool.some((item) => item.sections.some((section) => section.skill === each))) : []
  const activeSkill = skill !== 'all' && !availableSkills.includes(skill) ? 'all' : skill
  const limit = group.items.length
  const shownItems =
    activeSkill === 'all'
      ? group.items
      : pool.filter((item) => item.sections.some((section) => section.skill === activeSkill)).slice(0, limit)
  const more =
    group.moreFormatId === null ? undefined : (
      <AppLink to="/exams/formats/$formatId" params={{ formatId: group.moreFormatId }} search={kind === 'practice' ? { tab: 'practice' } : {}} data-part={`g2/${nth('sh', index)}/more`} className={GROUP_LINK}>
        {t('exam.hub.more')} ›
      </AppLink>
    )
  return (
    <section aria-labelledby={id} className="flex h-full min-w-0 flex-col gap-3 rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest md:p-6">
      <ExamGroupHeading part={`g2/${nth('sh', index)}`} id={id} title={t(kind === 'test' ? 'exam.hub.tests.title' : 'exam.kind.practice')} hint={t(HINT[kind][more === undefined && group.hidden > 0 ? 'more' : 'plain'])} link={more} />
      {availableSkills.length >= 2 ? (
        <div data-filter-bar="">
          <ToggleGroup
            aria-label={t('exam.hub.tests.title')}
            value={[activeSkill]}
            onValueChange={(value: string[]) => {
              const next = value[0]
              if (next === 'all' || next === 'listening' || next === 'reading') setSkill(next)
            }}
            className="flex-wrap"
          >
            <ToggleGroupItem value="all">{t('exam.chip.all')}</ToggleGroupItem>
            {availableSkills.map((each) => (
              <ToggleGroupItem key={each} value={each}>
                {t(`exam.skill.${each}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      ) : null}
      <ExamRows data-part={`g2/${nth('rows', index)}`} className="flex-1">
        {shownItems.map((item, row) => (
          <ExamListRow key={item.examId} item={item} chevron part={`g2/${nth('rows', index)}/${nth('row', row)}`} />
        ))}
      </ExamRows>
    </section>
  )
}

function HubBody(props: ExamHubViewProps) {
  const t = useT()
  const [targetOpen, setTargetOpen] = useState(false)
  const { open, openTotal, tests, practices, closedCount, mistakeSummary, remediations, formats, readinessFormat, readinessTarget, targets, scaleLevels, readiness, onSaveTarget, onClearTarget } = props
  return (
    <div className="relative mx-auto flex w-full max-w-312 flex-col gap-10 px-4 pt-8 pb-16 md:gap-12 md:px-6 md:pt-12">
      <ExamHubQuickCards mistakeSummary={mistakeSummary} remediations={remediations} />
      {readinessFormat != null && onSaveTarget !== undefined ? (
        <>
          <ExamReadinessCard
            formatName={readinessFormat.name}
            target={readinessTarget ?? null}
            readiness={readiness ?? null}
            onConfigure={() => setTargetOpen(true)}
          />
          <ExamTargetDialog
            open={targetOpen}
            onOpenChange={setTargetOpen}
            format={readinessFormat}
            formats={formats}
            targets={targets ?? []}
            scaleLevels={scaleLevels}
            onSave={onSaveTarget}
            onClear={onClearTarget}
          />
        </>
      ) : null}
      {open.length === 0 ? null : (
        <section aria-labelledby="exam-hub-open">
          <ExamGroupHeading
            part="sh"
            id="exam-hub-open"
            title={t('exam.hub.open')}
            link={
              openTotal <= open.length ? undefined : (
                <AppLink to="/exams/open" aria-label={t('exam.hub.seeAllOpenLabel')} data-part="sh/more" className={GROUP_LINK}>
                  {t('exam.hub.allOpen', { count: openTotal })} ›
                </AppLink>
              )
            }
          />
          <ul data-part="rows" className="flex flex-col gap-2">
            {open.map((item, index) => (
              <li
                key={item.attemptId}
                className="min-w-0 rounded-3xl border border-border bg-surface-raised px-5 py-4 shadow-card-rest"
              >
                <OpenAttemptRowContent item={item} part={`rows/${nth('row', index)}`} primary={index === 0} className="py-0" />
              </li>
            ))}
          </ul>
        </section>
      )}
      {tests.items.length + practices.items.length === 0 ? null : (
        <div data-part="g2" className="grid gap-6 lg:grid-cols-2 lg:*:last:odd:col-span-2">
          <ExamGroup id="exam-hub-tests" kind="test" group={tests} index={0} />
          <ExamGroup id="exam-hub-practices" kind="practice" group={practices} index={tests.items.length === 0 ? 0 : 1} />
        </div>
      )}
      <div className="rounded-3xl border border-border bg-surface-raised px-5 py-1 shadow-card-rest transition duration-200 ease-out hover:shadow-card-hover motion-safe:hover:-translate-y-0.5 motion-reduce:transition-none">
        <AppLink to="/exams/history" data-part="row" className={EXAM_ROW_LINK}>
          <MiniTrophy part="row/rlead/lic" />
          <span data-part="row/rb" className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span data-part="row/rb/tt" className="type-item text-foreground">{t('exam.history.title')}</span>
            <span data-part="row/rb/st" className="type-meta text-muted-foreground">{t('exam.hub.historyBody', { count: closedCount })}</span>
          </span>
          <ChevronRightIcon aria-hidden="true" data-part="row/end/go" className="size-5 shrink-0 text-link motion-safe:transition-transform motion-safe:group-hover/row:translate-x-0.5" />
        </AppLink>
      </div>
    </div>
  )
}

export function ExamHubView(props: ExamHubViewProps) {
  const t = useT()
  const { status, formats } = props
  const hasFormats = status === 'loading' || (status === 'ready' && formats.length > 0)
  return (
    <div data-launch-state={status} className="relative isolate flex flex-col bg-surface-tint">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-24 h-200 bg-linear-to-b from-muted/60 via-surface-tint/60 to-transparent" />
      <div className={cn(COLUMN, 'relative md:pt-4')}>
        <section aria-labelledby="exam-hub-title" data-part="band" className={STAGE}>
          <div className={cn('flex flex-col gap-2', hasFormats ? 'px-4 pt-5 pb-10 md:px-10 md:pt-8 md:pb-16' : 'px-4 py-6 md:px-10 md:py-10')}>
            <div data-part="band/ph" className="flex flex-col gap-2">
              <h1 id="exam-hub-title" data-part="band/ph/h1" className="type-display text-foreground max-md:sr-only">
                {t('exam.hub.title')}
              </h1>
              <p data-part="band/ph/lead" className="max-w-2xl type-lead text-muted-foreground">{t('exam.hub.description')}</p>
            </div>
          </div>
        </section>
        {status === 'loading' ? (
          <div className={FLOAT_TRAY}>
            <div role="status" aria-busy="true" aria-label={t('common.loading')} className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-4xl border border-border bg-surface-raised p-4 shadow-popover-elevated md:p-6">
                <Skeleton className="h-36" />
              </div>
              <div className="rounded-4xl border border-border bg-surface-raised p-4 shadow-popover-elevated max-md:hidden md:p-6">
                <Skeleton className="h-36" />
              </div>
            </div>
          </div>
        ) : status === 'ready' && formats.length > 0 ? (
          <div className={FLOAT_TRAY}>
            <ul
              aria-label={t('exam.hub.formats')}
              data-part="band/g2"
              className="-mx-4 flex scrollbar-none gap-4 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:gap-6 md:overflow-visible md:px-0 md:pb-0 lg:grid-cols-2 lg:*:last:odd:col-span-2 large-type:lg:grid-cols-1 large-type:lg:*:last:odd:col-span-1"
            >
              {formats.map((format, index) => (
                <ExamFormatCard key={format.id} format={format} part={`band/g2/${nth('fmt', index)}`} />
              ))}
            </ul>
          </div>
        ) : null}
      </div>
      {status === 'loading' ? (
        <div aria-busy="true" className="relative mx-auto w-full max-w-312 px-4 pt-8 pb-16 md:px-6 md:pt-12">
          <div className="rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest md:p-6">
            <ExamRowsSkeleton />
          </div>
        </div>
      ) : status === 'error' ? (
        <div className="relative mx-auto w-full max-w-312 px-4 pt-8 pb-16 md:px-6 md:pt-12">
          <ExamLoadError title="exam.hub.errorTitle" online={props.online} onRetry={props.onRetry} />
        </div>
      ) : formats.length === 0 ? (
        <div className="relative mx-auto w-full max-w-312 px-4 pt-8 pb-16 md:px-6 md:pt-12">
          <div className="rounded-4xl border border-border bg-surface-raised p-6 shadow-card-rest md:p-10">
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <FileTextIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t('exam.hub.emptyTitle')}</EmptyTitle>
                <EmptyDescription>{t('exam.hub.emptyBody')}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </div>
        </div>
      ) : (
        <HubBody {...props} />
      )}
    </div>
  )
}
