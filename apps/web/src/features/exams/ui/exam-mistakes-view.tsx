import { CheckCircle2Icon, PlayIcon, Trash2Icon } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from '@/components/ui/toast'
import { useT } from '@/shared/hooks/use-t'
import { glueLastWord } from '@/shared/lib/glue-last-word'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import {
  ActionGroup,
  AppLink,
  BentoGrid,
  ConfirmDialog,
  CoverIllustration,
  EMPTY_STATE_ILLUSTRATION,
  SectionSurface,
  StagePageShell,
} from '@/shared/ui'

import type { Skill } from '../domain/exam-model'
import { isMistakeDue, isMistakeMastered, type MistakeVaultEntry, type MistakeVaultSummary } from '../domain/mistake-srs'

import { BACK_LINK, BackLinkContent, ExamLoadError, ExamRowsSkeleton } from './exam-blocks'
import { SKILL_LABEL } from './use-exam-text'

type MistakeFilter = 'all' | 'due' | 'active' | 'mastered'

const SKILLS: readonly Skill[] = ['listening', 'reading']

export interface ExamMistakesViewProps {
  status: 'loading' | 'error' | 'ready'
  online: boolean
  onRetry: () => void
  entries: readonly MistakeVaultEntry[]
  summary: MistakeVaultSummary
  examIdByVersion?: Readonly<Record<string, string>>
  questionLabels?: Readonly<Record<string, { examTitle: string; number: number }>>
  onReview: (entryId: string, correct: boolean) => Promise<MistakeVaultEntry | null>
  onRemove: (entryId: string) => Promise<void>
  nowMs?: number
}

function statusOf(entry: MistakeVaultEntry, nowMs: number): 'due' | 'active' | 'mastered' {
  if (isMistakeMastered(entry)) return 'mastered'
  return isMistakeDue(entry, nowMs) ? 'due' : 'active'
}

export function ExamMistakesView(props: ExamMistakesViewProps) {
  const t = useT()
  const reduced = useReducedMotion()
  const [filter, setFilter] = useState<MistakeFilter>('all')
  const [removing, setRemoving] = useState<MistakeVaultEntry | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [now] = useState(() => props.nowMs ?? Date.now())
  const nowMs = props.nowMs ?? now

  const { status, entries, summary } = props
  const masteryPercent = summary.total === 0 ? 0 : clampPercent(Math.round((summary.masteredCount / summary.total) * 100))
  const hasTray = (status === 'ready' && entries.length > 0) || status === 'loading'

  const filtered = entries.filter((entry) => {
    const state = statusOf(entry, nowMs)
    if (filter === 'all') return true
    if (filter === 'due') return state === 'due'
    if (filter === 'active') return state !== 'mastered'
    return state === 'mastered'
  })

  const handleMarkRight = async (entry: MistakeVaultEntry) => {
    setPendingId(entry.id)
    try {
      const updated = await props.onReview(entry.id, true)
      if (updated !== null) {
        toast.add({
          title: updated.masteredAt !== null ? t('exam.mistakes.masteredToast') : t('exam.mistakes.boxUpToast', { box: updated.box }),
          type: 'success',
        })
      }
    } finally {
      setPendingId(null)
    }
  }

  const handleRemove = async () => {
    if (removing === null) return
    setPendingId(removing.id)
    try {
      await props.onRemove(removing.id)
      setRemoving(null)
    } finally {
      setPendingId(null)
    }
  }

  const leadText =
    status === 'ready' && summary.total > 0
      ? summary.dueCount > 0
        ? t('exam.mistakes.summary', { due: summary.dueCount, mastered: summary.masteredCount, total: summary.total })
        : t('exam.mistakes.allMastered', { mastered: summary.masteredCount, total: summary.total })
      : t('exam.mistakes.description')

  return (
    <StagePageShell
      launchState={status}
      ariaBusy={status === 'loading' || undefined}
      tone="exam"
      bandClassName={hasTray ? 'px-4 pt-3 pb-10 md:px-10 md:pt-7 md:pb-14' : 'px-4 pt-3 pb-6 md:px-10 md:pt-7 md:pb-9'}
      band={
        <section aria-labelledby="exam-mistakes-title" className="flex flex-col gap-3.5 md:gap-4">
          <AppLink to="/exams" className={cn(BACK_LINK, 'self-start max-md:hidden')}>
            <BackLinkContent label={t('exam.backToExams')} />
          </AppLink>
          <h1 id="exam-mistakes-title" className="text-balance type-title text-foreground md:type-display">
            {t('exam.mistakes.title')}
          </h1>
          <p className="max-w-2xl text-pretty type-lead text-muted-foreground">{glueLastWord(leadText)}</p>
          {status === 'loading' ? (
            <div aria-hidden="true" className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <Skeleton className="h-2.5 w-full max-w-md" />
              <Skeleton className="h-12 w-48" />
            </div>
          ) : status === 'ready' && summary.total > 0 ? (
            <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
              <div className="flex max-w-md flex-1 flex-col gap-2">
                <div
                  className="h-2.5 w-full overflow-hidden rounded-full bg-stage-rail"
                  role="progressbar"
                  aria-label={t('exam.mistakes.masteryLabel')}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={masteryPercent}
                >
                  <motion.div
                    initial={reduced ? false : { width: 0 }}
                    animate={{ width: `${masteryPercent}%` }}
                    transition={{ duration: reduced ? 0 : 0.45, ease: 'easeOut' }}
                    className="h-full rounded-full bg-stage-rail-fill"
                  />
                </div>
              </div>
              <AppLink to="/exams/sprint" className={cn(buttonVariants({ variant: 'default', size: 'lg' }), 'shrink-0 self-start md:self-auto')}>
                <PlayIcon data-icon="inline-start" aria-hidden="true" />
                {summary.dueCount > 0 ? t('exam.mistakes.reviewDueCta', { count: summary.dueCount }) : t('exam.mistakes.practiceCta')}
              </AppLink>
            </div>
          ) : null}
        </section>
      }
      tray={
        status === 'loading' ? (
          <SectionSurface surface="tray" aria-hidden="true" className="p-3.5 md:px-5">
            <Skeleton className="h-11 w-72 max-w-full" />
          </SectionSurface>
        ) : status === 'ready' && entries.length > 0 ? (
          <SectionSurface surface="tray" data-filter-bar="" className="p-3.5 md:px-5">
            <div className="-my-1 w-full scrollbar-none overflow-x-auto py-1">
              <Tabs value={filter} onValueChange={(value: MistakeFilter) => setFilter(value)} className="w-full">
                <TabsList aria-label={t('exam.mistakes.filterLabel')} className="grid w-max min-w-full grid-flow-col auto-cols-fr">
                  <TabsTrigger value="all">{t('exam.mistakes.filter.all', { count: summary.total })}</TabsTrigger>
                  <TabsTrigger value="due">{t('exam.mistakes.filter.due', { count: summary.dueCount })}</TabsTrigger>
                  <TabsTrigger value="active">{t('exam.mistakes.filter.active', { count: summary.activeCount })}</TabsTrigger>
                  <TabsTrigger value="mastered">{t('exam.mistakes.filter.mastered', { count: summary.masteredCount })}</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </SectionSurface>
        ) : undefined
      }
      bodyClassName="gap-6 pt-6 md:gap-8 md:pt-8"
    >
      {status === 'loading' ? (
        <SectionSurface className="p-5 md:p-6">
          <ExamRowsSkeleton rows={4} label={t('common.loading')} />
        </SectionSurface>
      ) : status === 'error' ? (
        <SectionSurface className="p-5 md:p-6">
          <ExamLoadError title="exam.mistakes.errorTitle" online={props.online} onRetry={props.onRetry} />
        </SectionSurface>
      ) : entries.length === 0 ? (
        <SectionSurface className="p-6 md:p-10">
          <Empty>
            <EmptyHeader>
              <EmptyMedia>
                <CoverIllustration illustrationKey={EMPTY_STATE_ILLUSTRATION['ST-C-REVIEW-EMPTY']} seed="ST-C-EXAM-MISTAKES-EMPTY" className="size-24" />
              </EmptyMedia>
              <EmptyTitle>{t('exam.mistakes.emptyTitle')}</EmptyTitle>
              <EmptyDescription>{glueLastWord(t('exam.mistakes.emptyBody'))}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <AppLink to="/exams" className={buttonVariants({ variant: 'outline' })}>
                {t('exam.backToExams')}
              </AppLink>
            </EmptyContent>
          </Empty>
        </SectionSurface>
      ) : (
        <>
          <section aria-labelledby="exam-mistakes-skills">
            <h2 id="exam-mistakes-skills" className="sr-only type-heading">
              {t('exam.mistakes.skillBreakdown')}
            </h2>
            <BentoGrid columns={2} className="md:grid-cols-2">
              {SKILLS.map((skill) => {
                const stat = summary.bySkill[skill]
                const skillPct = stat.total === 0 ? 0 : clampPercent(Math.round((stat.mastered / stat.total) * 100))
                return (
                  <SectionSurface key={skill} slot="mistake-skill-card" className="@container flex h-full min-w-0 flex-col justify-between gap-3 p-4 md:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="type-heading text-foreground">{t(SKILL_LABEL[skill])}</span>
                      <Badge variant="exam">{t('exam.mistakes.skillCount', { mastered: stat.mastered, total: stat.total, due: stat.due })}</Badge>
                    </div>
                    <Progress value={skillPct} aria-label={t(SKILL_LABEL[skill])} />
                  </SectionSurface>
                )
              })}
            </BentoGrid>
          </section>

          <section aria-label={t('exam.mistakes.filterLabel')} className="flex flex-col gap-3">
            {filtered.length === 0 ? (
              <SectionSurface className="p-6 text-center md:p-8">
                <p className="type-body text-muted-foreground">{t('exam.mistakes.filterEmpty')}</p>
              </SectionSurface>
            ) : (
              <ul className="flex flex-col gap-3">
                {filtered.map((entry) => {
                  const state = statusOf(entry, nowMs)
                  const busy = pendingId === entry.id
                  const examId = props.examIdByVersion?.[entry.versionId]
                  const label = props.questionLabels?.[`${entry.versionId}:${entry.questionRef}`]
                  const sprintSearch =
                    examId === undefined
                      ? { skill: entry.skill, versionId: entry.versionId, questionRef: entry.questionRef }
                      : { skill: entry.skill, versionId: entry.versionId, questionRef: entry.questionRef, examId }
                  return (
                    <li key={entry.id} className="min-w-0">
                      <SectionSurface radius="lg" className="flex min-w-0 flex-col gap-3.5 p-4 md:flex-row md:items-center md:justify-between md:px-5">
                        <div className="flex min-w-0 flex-1 items-start justify-between gap-2">
                          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="type-item text-foreground">
                                {label === undefined ? t('exam.mistakes.questionUnknown') : t('exam.result.questionNumber', { number: label.number })}
                              </span>
                              <Badge variant="exam">{t(SKILL_LABEL[entry.skill])}</Badge>
                              <Badge variant="accent">{t('exam.mistakes.box', { box: entry.box })}</Badge>
                              <Badge variant={state === 'mastered' ? 'success' : 'secondary'}>
                                {t(`exam.mistakes.status.${state}`)}
                              </Badge>
                            </div>
                            {label === undefined ? null : (
                              <p data-free-name="" className="min-w-0 break-keep type-meta text-muted-foreground">
                                {label.examTitle}
                              </p>
                            )}
                            <p className="type-meta text-muted-foreground">{glueLastWord(t('exam.mistakes.wrongCount', { count: entry.wrongCount }))}</p>
                          </div>
                          <Button
                            variant="quiet"
                            size="icon-sm"
                            aria-label={t('exam.mistakes.remove')}
                            disabled={busy}
                            onClick={() => setRemoving(entry)}
                            className="shrink-0 md:hidden"
                          >
                            <Trash2Icon aria-hidden="true" />
                          </Button>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <ActionGroup className="w-full md:w-auto">
                            {state !== 'mastered' ? (
                              <Button variant="outline" size="sm" disabled={busy} onClick={() => void handleMarkRight(entry)}>
                                <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
                                {t('exam.mistakes.markRight')}
                              </Button>
                            ) : null}
                            <AppLink to="/exams/sprint" search={sprintSearch} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                              {t('exam.mistakes.drillOne')}
                            </AppLink>
                          </ActionGroup>
                          <Button
                            variant="quiet"
                            size="icon-sm"
                            aria-label={t('exam.mistakes.remove')}
                            disabled={busy}
                            onClick={() => setRemoving(entry)}
                            className="hidden shrink-0 md:inline-flex"
                          >
                            <Trash2Icon aria-hidden="true" />
                          </Button>
                        </div>
                      </SectionSurface>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </>
      )}

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && pendingId === null && setRemoving(null)}
        title={t('exam.mistakes.removeTitle')}
        description={t('exam.mistakes.removeBody')}
        confirmLabel={t('exam.mistakes.removeConfirm')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => void handleRemove()}
        destructive
        pending={pendingId !== null}
      />
    </StagePageShell>
  )
}
