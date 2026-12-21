import { CheckIcon, ChevronRightIcon, DownloadIcon, EllipsisVerticalIcon, FileTextIcon, HeadphonesIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Progress } from '@/components/ui/progress'
import { Spinner } from '@/components/ui/spinner'
import { toast } from '@/components/ui/toast'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, AppLink, ConfirmDialog, ExamPaper } from '@/shared/ui'

import type { MediaCacheProgress } from '../data/exam-media-cache'
import type { ExamOverview, OpenAttempt } from '../data/exam-overview'
import { attemptProgress } from '../domain/attempt-progress'
import type { ExamDownloadState } from '../hooks/use-exam-download'
import type { StartChoice } from '../screens/exam-detail-model'

import { BACK_LINK, BackLinkContent, EXAM_FLOAT_TRAY, EXAM_STAGE_BAND, EXAM_STAGE_COLUMN } from './exam-blocks'
import { formatExamBytes } from './exam-ui'
import { featuresLine, minutesOf, SKILL_LABEL, scopeLine, useExamText } from './use-exam-text'
import { nth } from './use-part-names'

const SKILL_ICON = { listening: HeadphonesIcon, reading: FileTextIcon } as const

export type AssignmentNotice = { status: 'none' } | { status: 'missing' } | { status: 'ready'; label: string; detail: string; blocked: string | null }

export interface ExamDetailStageProps {
  overview: ExamOverview
  formatName: string | null
  choices: readonly StartChoice[]
  running: OpenAttempt | null
  onStartRequest: (choice: StartChoice | null) => void
  download: ExamDownloadState
  mediaProgress?: MediaCacheProgress | null
  mediaCached?: boolean
  offlineMediaBytes?: number
  onDownloadRequest: () => void
  onRemoveDownload: () => Promise<void>
  assignment: AssignmentNotice
}

function DownloadState({
  download,
  mediaProgress = null,
  mediaCached = false,
  offlineMediaBytes = 0,
  hasOpenAttempt,
  onDownloadRequest,
  onRemoveDownload,
}: Pick<ExamDetailStageProps, 'download' | 'mediaProgress' | 'mediaCached' | 'offlineMediaBytes' | 'onDownloadRequest' | 'onRemoveDownload'> & { hasOpenAttempt: boolean }) {
  const t = useT()
  const [removing, setRemoving] = useState(false)
  const [pending, setPending] = useState(false)
  const [prevHasOpenAttempt, setPrevHasOpenAttempt] = useState(hasOpenAttempt)
  if (prevHasOpenAttempt !== hasOpenAttempt) {
    setPrevHasOpenAttempt(hasOpenAttempt)
    if (hasOpenAttempt) setRemoving(false)
  }
  if (download.status === 'checking') return null
  if (download.status === 'fetching') {
    return (
      <span role="status" className="inline-flex min-h-12 items-center gap-2 type-meta text-muted-foreground md:min-h-13">
        <Spinner aria-hidden="true" />
        {download.waiting ? t('exam.download.waiting') : download.keep ? t('exam.download.fetching') : t('exam.download.fetchingPassing')}
      </span>
    )
  }
  if (download.status === 'onDevice') {
    const remove = () => {
      if (hasOpenAttempt) {
        setRemoving(false)
        return
      }
      setPending(true)
      onRemoveDownload()
        .then(
          () => {
            toast.add({ title: t('exam.download.removed'), type: 'success' })
            setRemoving(false)
          },
          () => toast.add({ title: t('exam.download.removeFailed'), type: 'error', priority: 'high' }),
        )
        .finally(() => setPending(false))
    }
    return (
      <span className="inline-flex flex-wrap items-center gap-2">
        <span className="inline-flex min-h-12 items-center gap-1.5 type-meta text-muted-foreground md:min-h-13">
          {download.kept ? <CheckIcon aria-hidden="true" className="size-4 text-success" /> : null}
          {t(download.kept ? 'exam.download.onDevice' : 'exam.download.onDeviceForNow', { size: formatExamBytes(download.bytes + offlineMediaBytes) })}
        </span>
        {download.kept ? null : (
          <Button variant="ghost" size="lg" onClick={onDownloadRequest}>
            <DownloadIcon data-icon="inline-start" aria-hidden="true" />
            {t('exam.download.keep')}
          </Button>
        )}
        {mediaCached ? <Badge variant="success">{t('exam.download.mediaReady', { size: formatExamBytes(offlineMediaBytes) })}</Badge> : null}
        {mediaProgress !== null && mediaProgress.total > 0 ? (
          <span role="status" className="inline-flex items-center gap-2 type-meta text-muted-foreground">
            <Spinner aria-hidden="true" />
            {t('exam.download.mediaProgress', { done: mediaProgress.done, total: mediaProgress.total, size: formatExamBytes(mediaProgress.bytes) })}
          </span>
        ) : null}
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="quiet" size="icon-sm" aria-label={t('exam.detail.downloadMenu')} />}>
            <EllipsisVerticalIcon aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              <DropdownMenuItem variant="destructive" disabled={hasOpenAttempt} onClick={() => setRemoving(true)}>
                <Trash2Icon aria-hidden="true" />
                {t('exam.download.remove')}
              </DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <ConfirmDialog
          open={removing && !hasOpenAttempt}
          onOpenChange={(open) => !pending && setRemoving(open)}
          title={t('exam.download.removeTitle')}
          description={t('exam.download.removeBody')}
          confirmLabel={t('exam.download.removeConfirm')}
          cancelLabel={t('common.cancel')}
          onConfirm={remove}
          destructive
          pending={pending}
        />
      </span>
    )
  }
  return (
    <Button variant="ghost" size="lg" onClick={onDownloadRequest} disabled={!download.online}>
      <DownloadIcon data-icon="inline-start" aria-hidden="true" />
      {t('exam.detail.download')}
    </Button>
  )
}

export function ExamDetailStage(props: ExamDetailStageProps) {
  const t = useT()
  const text = useExamText()
  const { overview, choices, running, download, assignment } = props
  const features = featuresLine(t, overview.version.features)
  const sections = overview.version.sections.map((section) => t('exam.detail.sectionLine', { skill: t(SKILL_LABEL[section.skill]), questions: section.questionCount, minutes: minutesOf(section.durationSeconds) })).join(', ')
  const first = choices[0] ?? null
  const fetching = download.status === 'fetching'
  const blocked = !overview.version.open || (assignment.status === 'ready' && assignment.blocked !== null)
  const runningTotal = running?.skill == null ? overview.version.questionCount : (overview.version.sections.find((section) => section.skill === running.skill)?.questionCount ?? overview.version.questionCount)
  const runningProgress = running === null ? null : attemptProgress(running.answered, runningTotal)
  const runningLabel = runningProgress === null ? '' : t('exam.detail.runningAnswered', { answered: runningProgress.answered, total: runningProgress.total })
  return (
    <div className={EXAM_STAGE_COLUMN}>
      <section aria-labelledby="exam-detail-title" data-part="band" className={EXAM_STAGE_BAND}>
        <div data-part="band/ehead" className="flex flex-col gap-6 px-4 pt-4 pb-8 md:px-10 md:pt-6 md:pb-10 lg:flex-row lg:items-start lg:justify-between lg:gap-12">
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <AppLink to="/exams/formats/$formatId" params={{ formatId: overview.formatId }} search={overview.kind === 'practice' ? { tab: 'practice' } : {}} className={cn(BACK_LINK, 'self-start max-md:hidden')}>
              <BackLinkContent label={props.formatName ?? t('exam.list.title')} />
            </AppLink>
            <div data-part="band/ehead/cl" className="flex flex-wrap gap-2">
              <Badge variant="exam" data-part="band/ehead/cl/chip">{t(overview.kind === 'test' ? 'exam.kind.test' : 'exam.kind.practice')}</Badge>
              {features === '' ? null : features.split(', ').map((feature, index) => <Badge key={feature} variant="secondary" data-part={`band/ehead/cl/${nth('chip', index + 1)}`}>{feature}</Badge>)}
            </div>
            <div className="flex flex-col gap-2">
              <h1 id="exam-detail-title" data-part="band/ehead/h1" data-free-name="" className="break-keep type-display text-foreground">
                {glueLastWord(overview.title)}
              </h1>
              <p data-part="band/ehead/lead" className="type-lead text-muted-foreground">{sections}</p>
            </div>
          </div>
          <div className="shrink-0 max-lg:hidden">
            <ExamPaper
              part="band/ehead/scl"
              size="md"
              format={props.formatName ?? overview.code}
              heading={text.skillsLine(overview.version.sections.map((section) => section.skill))}
              lang={text.locale}
              label={t('exam.hub.sample.label', { format: props.formatName ?? overview.title })}
            />
          </div>
        </div>
      </section>
      <div className={EXAM_FLOAT_TRAY}>
        <div className="flex flex-col gap-5 rounded-4xl border border-border bg-surface-raised p-5 shadow-popover-elevated md:p-6">
          {assignment.status === 'missing' ? (
            <Alert>
              <AlertDescription>{t('exam.assignment.missing')}</AlertDescription>
            </Alert>
          ) : assignment.status === 'ready' ? (
            <Alert>
              <AlertTitle>{assignment.label}</AlertTitle>
              <AlertDescription>{assignment.blocked ?? assignment.detail}</AlertDescription>
            </Alert>
          ) : null}
          {overview.version.open ? null : (
            <Alert>
              <AlertDescription>{t('exam.detail.closed')}</AlertDescription>
            </Alert>
          )}
          {overview.version.sections.length > 1 ? (
            <div className="grid gap-3 md:grid-cols-2 md:*:last:odd:col-span-2">
              {overview.version.sections.map((section) => {
                const Icon = SKILL_ICON[section.skill]
                const tileTone = section.skill === 'listening' ? 'bg-pillar-vocab text-pillar-vocab-foreground' : 'bg-pillar-exam text-pillar-exam-foreground'
                return (
                  <div key={section.skill} className="flex h-full items-center gap-3 rounded-2xl bg-surface-tint px-4 py-3">
                    <span aria-hidden="true" className={cn('grid size-11 shrink-0 place-items-center rounded-xl', tileTone)}>
                      <Icon className="size-5" />
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="type-item text-foreground">{t(SKILL_LABEL[section.skill])}</span>
                      <span className="type-meta text-muted-foreground">
                        {t('exam.detail.sectionLine', { skill: t(SKILL_LABEL[section.skill]), questions: section.questionCount, minutes: minutesOf(section.durationSeconds) })}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : null}
          <div className={cn('flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8', overview.version.sections.length > 1 && 'border-t border-border pt-4')}>
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              {overview.version.sections.length === 1 ? (
                (() => {
                  const section = overview.version.sections[0]!
                  const Icon = SKILL_ICON[section.skill]
                  const tileTone = section.skill === 'listening' ? 'bg-pillar-vocab text-pillar-vocab-foreground' : 'bg-pillar-exam text-pillar-exam-foreground'
                  return (
                    <div className="flex items-center gap-3.5">
                      <span aria-hidden="true" className={cn('grid size-11 shrink-0 place-items-center rounded-xl', tileTone)}>
                        <Icon className="size-5" />
                      </span>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="type-item text-foreground">{t(SKILL_LABEL[section.skill])}</span>
                        <span className="type-meta text-muted-foreground">
                          {t('exam.detail.sectionLine', { skill: t(SKILL_LABEL[section.skill]), questions: section.questionCount, minutes: minutesOf(section.durationSeconds) })}
                        </span>
                      </div>
                    </div>
                  )
                })()
              ) : null}
              {runningProgress === null ? null : (
                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="accent">{t('exam.hub.badgeRunning')}</Badge>
                    <p data-part="band/ehead/meta" className="type-meta text-muted-foreground">{runningLabel}</p>
                  </div>
                  <Progress value={clampPercent(runningProgress.percent)} size="sm" aria-label={runningLabel} className="max-w-sm" />
                </div>
              )}
              {running === null && !blocked ? (
                <p data-part="band/ehead/meta" className="type-meta text-muted-foreground">{first?.mode === 'mock' ? t('exam.detail.mockNote') : t('exam.intro.note.practice')}</p>
              ) : null}
            </div>
            <div className="flex shrink-0 flex-col gap-3 lg:items-end">
              <ActionGroup data-part="band/ehead/cl-2">
                <DownloadState
                  download={download}
                  mediaProgress={props.mediaProgress}
                  mediaCached={props.mediaCached}
                  offlineMediaBytes={props.offlineMediaBytes}
                  hasOpenAttempt={props.overview.open.length > 0}
                  onDownloadRequest={props.onDownloadRequest}
                  onRemoveDownload={props.onRemoveDownload}
                />
                {choices.length > 1 && !blocked && (first?.mode === 'mock' || running !== null) ? (
                  <Button variant="outline" size="lg" data-part="band/ehead/cl-2/btn-2" disabled={fetching} onClick={() => props.onStartRequest(null)}>
                    {first?.mode === 'mock' ? t('exam.detail.partMock') : t('exam.detail.practice')}
                  </Button>
                ) : null}
                {running !== null ? (
                  <AppLink to="/exams/attempts/$attemptId" params={{ attemptId: running.attemptId }} data-part="band/ehead/cl-2/btn" className={buttonVariants({ size: 'lg' })}>
                    {t('exam.attempt.resume')}
                    <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
                  </AppLink>
                ) : first === null || blocked ? null : (
                  <Button size="lg" data-part="band/ehead/cl-2/btn" disabled={fetching} onClick={() => props.onStartRequest(choices.length > 1 && first.mode === 'practice' ? null : first)}>
                    {first.mode === 'mock' ? scopeLine(t, 'mock', null) : t('exam.detail.practice')}
                    <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
                  </Button>
                )}
              </ActionGroup>
              {props.mediaProgress !== null && props.mediaProgress !== undefined && props.mediaProgress.total > 0 ? (
                <Progress
                  value={clampPercent(Math.round((props.mediaProgress.done / props.mediaProgress.total) * 100))}
                  size="sm"
                  aria-label={t('exam.download.mediaProgress', {
                    done: props.mediaProgress.done,
                    total: props.mediaProgress.total,
                    size: formatExamBytes(props.mediaProgress.bytes),
                  })}
                  className="w-full max-w-72"
                />
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
