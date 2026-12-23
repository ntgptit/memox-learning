import { ChevronRightIcon } from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { AppLink, CoverIllustration, EMPTY_STATE_ILLUSTRATION, MiniTrophy } from '@/shared/ui'

import type { ExamFormat } from '../data/exam-catalogue'
import type { MyRemediation } from '../data/exam-class-heatmap'
import type { ExamTargetInput } from '../data/exam-mistake-store'
import type { Skill } from '../domain/exam-model'
import type { ExamReadiness, ExamTarget } from '../domain/readiness'

import { EXAM_ROW_LINK, ExamLoadError, ExamRows, GROUP_LINK } from './exam-blocks'
import { ExamFormatCard, ExamFormatCardSkeleton } from './exam-format-card'
import { ExamHubRemediations } from './exam-hub-remediations'
import { ExamHubShortcuts, type MistakeSummary } from './exam-hub-shortcuts'
import { ExamHubStage, ExamHubStageSkeleton, type ExamHubStageItem } from './exam-hub-stage'
import { ExamListRow, type ExamListItem } from './exam-list-row'
import { ExamReadinessBlock } from './exam-readiness-block'
import { ExamTargetDialog } from './exam-target-dialog'
import { nth } from './use-part-names'

const HINT = {
  test: { plain: 'exam.hub.tests.hint', more: 'exam.hub.tests.hintMore' },
  practice: { plain: 'exam.hub.practice.hint', more: 'exam.hub.practice.hintMore' },
} as const

const SKILL_TABS: readonly Skill[] = ['listening', 'reading']

const FIRST_BLOCKS = 'grid grid-cols-1 gap-7 md:gap-10 lg:grid-cols-fill-content lg:gap-y-11'
const BESIDE_STAGE = 'max-lg:order-last lg:w-80 xl:w-88'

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
  stage: ExamHubStageItem | null
  tests: ExamHubGroup
  practices: ExamHubGroup
  closedCount: number
  mistakeSummary?: MistakeSummary
  remediations?: readonly MyRemediation[]
  readinessFormat?: ExamFormat | null
  readinessTarget?: ExamTarget | null
  targets?: readonly ExamTarget[]
  scaleLevels?: Readonly<Record<string, readonly number[]>>
  readiness?: ExamReadiness | null
  onSaveTarget?: (input: ExamTargetInput) => Promise<unknown>
  onClearTarget?: (targetId: string) => Promise<void>
}

function ExamFormats({ busy = false, children }: { busy?: boolean; children: ReactNode }) {
  const t = useT()
  return (
    <section aria-labelledby="exam-hub-formats" data-part="fmts" className="min-w-0 lg:col-span-2">
      <h2 id="exam-hub-formats" data-part="fmts/h2" className="type-heading text-foreground">
        {t('exam.hub.formats')}
      </h2>
      <ul aria-hidden={busy || undefined} className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 md:*:last:odd:col-span-2 lg:gap-6 large-type:max-lg:grid-cols-1 large-type:max-lg:*:last:odd:col-span-1">
        {children}
      </ul>
    </section>
  )
}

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
  const head = `g2/${nth('sh', index)}`
  const rows = `g2/${nth('rows', index)}`
  const single = group.moreFormatId
  return (
    <section aria-labelledby={id} className="@container min-w-0">
      <div data-part={head} className="flex flex-wrap items-center gap-x-4">
        <h2 id={id} data-part={`${head}/h2`} className="min-w-0 flex-1 type-heading text-foreground md:flex md:min-h-11 md:items-center">
          {t(kind === 'test' ? 'exam.hub.tests.title' : 'exam.kind.practice')}
        </h2>
        {single === null ? null : (
          <AppLink to="/exams/formats/$formatId" params={{ formatId: single }} search={kind === 'practice' ? { tab: 'practice' } : {}} data-part={`${head}/more`} className={cn(GROUP_LINK, 'max-md:-my-2.5')}>
            {t('exam.hub.more')}
            <ChevronRightIcon aria-hidden="true" className="size-4" />
          </AppLink>
        )}
        {availableSkills.length < 2 ? null : (
          <div data-filter-bar="" className={cn('order-last basis-full pt-3', single === null && '@md:order-none @md:basis-auto @md:pt-0')}>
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
        )}
        <p data-part={`${head}/meta`} className="basis-full pt-0.5 type-meta text-muted-foreground">
          {t(HINT[kind][single === null && group.hidden > 0 ? 'more' : 'plain'])}
        </p>
      </div>
      <ExamRows data-part={rows} className="mt-3 md:mt-4">
        {shownItems.map((item, row) => (
          <ExamListRow key={item.examId} item={item} part={`${rows}/${nth('row', row)}`} />
        ))}
      </ExamRows>
    </section>
  )
}

function ExamGoal({ format, props }: { format: ExamFormat; props: ExamHubViewProps & { onSaveTarget: (input: ExamTargetInput) => Promise<unknown> } }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <ExamReadinessBlock formatName={format.name} target={props.readinessTarget ?? null} readiness={props.readiness ?? null} onConfigure={() => setOpen(true)} />
      <ExamTargetDialog
        open={open}
        onOpenChange={setOpen}
        format={format}
        formats={props.formats}
        targets={props.targets ?? []}
        scaleLevels={props.scaleLevels}
        onSave={props.onSaveTarget}
        onClear={props.onClearTarget}
      />
    </>
  )
}

function HistoryRow({ closedCount }: { closedCount: number }) {
  const t = useT()
  return (
    <div className="border-y border-border">
      <AppLink to="/exams/history" data-part="row" className={EXAM_ROW_LINK}>
        <MiniTrophy part="row/rlead/lic" />
        <span data-part="row/rb" className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span data-part="row/rb/tt" className="type-item text-foreground">{t('exam.history.title')}</span>
          <span data-part="row/rb/st" className="type-meta text-muted-foreground">{t('exam.hub.historyBody', { count: closedCount })}</span>
        </span>
        <ChevronRightIcon aria-hidden="true" data-part="row/end/go" className="size-5 shrink-0 text-link" />
      </AppLink>
    </div>
  )
}

function HubBody(props: ExamHubViewProps) {
  const { stage, formats, tests, practices, closedCount, mistakeSummary, remediations, readinessFormat, onSaveTarget } = props
  return (
    <div className="flex flex-col gap-7 md:gap-12">
      <div className={FIRST_BLOCKS}>
        {stage === null ? null : <ExamHubStage item={stage} />}
        <ExamHubShortcuts mistakeSummary={mistakeSummary} beside={stage !== null} className={stage === null ? 'max-lg:order-last lg:col-span-2' : BESIDE_STAGE} />
        <ExamFormats>
          {formats.map((format, index) => (
            <ExamFormatCard key={format.id} format={format} part={`fmts/${nth('fmt', index)}`} />
          ))}
        </ExamFormats>
      </div>
      <ExamHubRemediations items={remediations ?? []} />
      {readinessFormat == null || onSaveTarget === undefined ? null : <ExamGoal format={readinessFormat} props={{ ...props, onSaveTarget }} />}
      {tests.items.length + practices.items.length === 0 ? null : (
        <div data-part="g2" className="grid grid-cols-1 gap-7 md:grid-cols-2 md:gap-x-10 md:*:only:col-span-2 lg:gap-x-14 large-type:max-lg:grid-cols-1 large-type:max-lg:*:only:col-span-1">
          <ExamGroup id="exam-hub-tests" kind="test" group={tests} index={0} />
          <ExamGroup id="exam-hub-practices" kind="practice" group={practices} index={tests.items.length === 0 ? 0 : 1} />
        </div>
      )}
      <HistoryRow closedCount={closedCount} />
    </div>
  )
}

function HubLoading({ mistakeSummary }: { mistakeSummary?: MistakeSummary }) {
  return (
    <div className={FIRST_BLOCKS}>
      <ExamHubStageSkeleton />
      <ExamHubShortcuts mistakeSummary={mistakeSummary} beside className={BESIDE_STAGE} />
      <ExamFormats busy>
        <ExamFormatCardSkeleton />
        <ExamFormatCardSkeleton />
      </ExamFormats>
    </div>
  )
}

function HubEmpty() {
  const t = useT()
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia>
          <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-EXAM-HUB-EMPTY']} seed="ST-C-EXAM-HUB-EMPTY" className="size-28" />
        </EmptyMedia>
        <EmptyTitle>{t('exam.hub.emptyTitle')}</EmptyTitle>
        <EmptyDescription>{t('exam.hub.emptyBody')}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

function hubContent(props: ExamHubViewProps): ReactNode {
  if (props.status === 'loading') return <HubLoading mistakeSummary={props.mistakeSummary} />
  if (props.status === 'error') return <ExamLoadError title="exam.hub.errorTitle" online={props.online} onRetry={props.onRetry} />
  if (props.formats.length === 0) return <HubEmpty />
  return <HubBody {...props} />
}

export function ExamHubView(props: ExamHubViewProps) {
  const t = useT()
  return (
    <div data-launch-state={props.status} className="flex flex-1 flex-col bg-background">
      <div className="mx-auto flex w-full max-w-312 min-w-0 flex-col px-4 pt-4 pb-14 md:px-6 md:pt-7 md:pb-16">
        <h1 data-part="ph/h1" className="type-display text-foreground max-md:sr-only md:mb-5">
          {t('exam.hub.title')}
        </h1>
        {hubContent(props)}
      </div>
    </div>
  )
}
