import { CheckCircle2Icon, ChevronLeftIcon, PlayIcon, SparklesIcon, Trash2Icon } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toast } from '@/components/ui/toast'
import { useT } from '@/shared/hooks/use-t'
import { clampPercent } from '@/shared/lib/percent'
import { cn } from '@/shared/lib/utils'
import { AppLink, ConfirmDialog } from '@/shared/ui'

import type { Skill } from '../domain/exam-model'
import { isMistakeDue, isMistakeMastered, type MistakeVaultEntry, type MistakeVaultSummary } from '../domain/mistake-srs'

import { EXAM_BENTO_CARD, EXAM_PAGE_SHELL, ExamFramedRowsSkeleton, ExamLoadError } from './exam-blocks'
import { SKILL_LABEL } from './use-exam-text'

type MistakeFilter = 'all' | 'due' | 'active' | 'mastered'

const STAGE = 'dark scheme-stage overflow-x-clip bg-stage bg-stage-exam rounded-b-4xl text-foreground shadow-paper-lift md:rounded-4xl'
const COLUMN = 'mx-auto w-full max-w-312 md:px-6'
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

  return (
    <div data-launch-state={status} className={EXAM_PAGE_SHELL}>
      <div className={cn(COLUMN, 'relative md:pt-4')}>
        <section aria-labelledby="exam-mistakes-title" data-part="band" className={STAGE}>
          <div className="flex flex-col gap-4 px-4 pt-4 pb-6 md:px-10 md:pt-7 md:pb-9">
            <div className="flex items-center gap-2">
              <AppLink to="/exams" aria-label={t('exam.backToExams')} className={buttonVariants({ variant: 'quiet', size: 'icon' })}>
                <ChevronLeftIcon aria-hidden="true" />
              </AppLink>
              <h1 id="exam-mistakes-title" className="type-title text-foreground md:type-display">
                {t('exam.mistakes.title')}
              </h1>
            </div>
            <p className="max-w-2xl type-lead text-muted-foreground">
              {status === 'ready' && summary.total > 0
                ? summary.dueCount > 0
                  ? t('exam.mistakes.summary', { due: summary.dueCount, mastered: summary.masteredCount, total: summary.total })
                  : t('exam.mistakes.allMastered', { mastered: summary.masteredCount, total: summary.total })
                : t('exam.mistakes.description')}
            </p>
            {status === 'ready' && summary.total > 0 ? (
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="flex max-w-md flex-1 flex-col gap-2">
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-stage-rail" role="progressbar" aria-label={t('exam.mistakes.masteryLabel')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={masteryPercent}>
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
          </div>
        </section>
      </div>

      <main className="mx-auto flex w-full max-w-312 flex-col gap-8 px-4 pt-6 pb-16 md:px-6 md:pt-8">
        {status === 'loading' ? (
          <ExamFramedRowsSkeleton count={4} label={t('common.loading')} />
        ) : status === 'error' ? (
          <ExamLoadError title="exam.mistakes.errorTitle" online={props.online} onRetry={props.onRetry} />
        ) : entries.length === 0 ? (
          <div className={EXAM_BENTO_CARD}>
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <SparklesIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t('exam.mistakes.emptyTitle')}</EmptyTitle>
                <EmptyDescription>{t('exam.mistakes.emptyBody')}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <AppLink to="/exams" className={buttonVariants({ variant: 'outline' })}>
                  {t('exam.backToExams')}
                </AppLink>
              </EmptyContent>
            </Empty>
          </div>
        ) : (
          <>
            <section aria-labelledby="exam-mistakes-skills" className="grid gap-4 md:grid-cols-2">
              <h2 id="exam-mistakes-skills" className="sr-only">
                {t('exam.mistakes.skillBreakdown')}
              </h2>
              {SKILLS.map((skill) => {
                const stat = summary.bySkill[skill]
                const skillPct = stat.total === 0 ? 0 : clampPercent(Math.round((stat.mastered / stat.total) * 100))
                return (
                  <div key={skill} className="flex h-full flex-col gap-3 rounded-4xl border border-border bg-surface-raised p-5 shadow-card-rest">
                    <div className="flex items-center justify-between gap-2">
                      <span className="type-heading text-foreground">{t(SKILL_LABEL[skill])}</span>
                      <Badge variant="exam">{t('exam.mistakes.skillCount', { mastered: stat.mastered, total: stat.total, due: stat.due })}</Badge>
                    </div>
                    <Progress value={skillPct} aria-label={t(SKILL_LABEL[skill])} />
                  </div>
                )
              })}
            </section>

            <section aria-label={t('exam.mistakes.filterLabel')} className="flex flex-col gap-4">
              <div data-filter-bar="" className="scrollbar-none overflow-x-auto">
                <Tabs value={filter} onValueChange={(value: MistakeFilter) => setFilter(value)}>
                  <TabsList aria-label={t('exam.mistakes.filterLabel')}>
                    <TabsTrigger value="all">{t('exam.mistakes.filter.all', { count: summary.total })}</TabsTrigger>
                    <TabsTrigger value="due">{t('exam.mistakes.filter.due', { count: summary.dueCount })}</TabsTrigger>
                    <TabsTrigger value="active">{t('exam.mistakes.filter.active', { count: summary.activeCount })}</TabsTrigger>
                    <TabsTrigger value="mastered">{t('exam.mistakes.filter.mastered', { count: summary.masteredCount })}</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              {filtered.length === 0 ? (
                <div className={cn(EXAM_BENTO_CARD, 'text-center')}>
                  <p className="type-body text-muted-foreground">{t('exam.mistakes.filterEmpty')}</p>
                </div>
              ) : (
                <ul className="flex flex-col gap-3">
                  {filtered.map((entry) => {
                    const state = statusOf(entry, nowMs)
                    const busy = pendingId === entry.id
                    const examId = props.examIdByVersion?.[entry.versionId]
                    const label = props.questionLabels?.[`${entry.versionId}:${entry.questionRef}`]
                    return (
                      <li
                        key={entry.id}
                        className="flex flex-col gap-3 rounded-3xl border border-border bg-surface-raised p-4 shadow-card-rest md:flex-row md:items-center md:justify-between md:px-5"
                      >
                        <div className="flex min-w-0 flex-col gap-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="type-item text-foreground">{label === undefined ? t('exam.mistakes.questionUnknown') : t('exam.result.questionNumber', { number: label.number })}</span>
                            <Badge variant="exam">{t(SKILL_LABEL[entry.skill])}</Badge>
                            <Badge variant="accent">{t('exam.mistakes.box', { box: entry.box })}</Badge>
                            <Badge variant={state === 'mastered' ? 'success' : state === 'due' ? 'secondary' : 'secondary'}>
                              {t(`exam.mistakes.status.${state}`)}
                            </Badge>
                          </div>
                          {label === undefined ? null : <p className="type-meta text-muted-foreground">{label.examTitle}</p>}
                          <p className="type-meta text-muted-foreground">{t('exam.mistakes.wrongCount', { count: entry.wrongCount })}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {state !== 'mastered' ? (
                            <Button variant="outline" size="sm" disabled={busy} onClick={() => void handleMarkRight(entry)}>
                              <CheckCircle2Icon data-icon="inline-start" aria-hidden="true" />
                              {t('exam.mistakes.markRight')}
                            </Button>
                          ) : null}
                          <AppLink
                            to="/exams/sprint"
                            search={
                              examId === undefined
                                ? { skill: entry.skill, versionId: entry.versionId, questionRef: entry.questionRef }
                                : { skill: entry.skill, versionId: entry.versionId, questionRef: entry.questionRef, examId }
                            }
                            className={buttonVariants({ variant: 'outline', size: 'sm' })}
                          >
                            {t('exam.mistakes.drillOne')}
                          </AppLink>
                          <Button variant="ghost" size="icon-sm" aria-label={t('exam.mistakes.remove')} disabled={busy} onClick={() => setRemoving(entry)}>
                            <Trash2Icon aria-hidden="true" />
                          </Button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </>
        )}
      </main>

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
    </div>
  )
}
