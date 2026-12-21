import { ChevronRightIcon, RotateCcwIcon } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { ActionGroup, AppLink } from '@/shared/ui'

import { attemptProgress } from '../domain/attempt-progress'
import { practiceTiming } from '../domain/attempt-settings'
import { formatClock } from '../domain/exam-clock'
import { reachedLevel } from '../domain/exam-grading'
import type { AttemptResult } from '../domain/exam-model'
import { percent } from '../domain/result-summary'
import type { ExamLink } from '../hooks/use-exam-routes'

import { EXAM_STAGE_BAND } from './exam-blocks'
import { scopeLine, type Translate } from './use-exam-text'

export interface ExamScoreSheetProps {
  result: AttemptResult
  change: number | null
  hasRuler: boolean
  hasTray?: boolean
  trialScope: string | null
  review: ExamLink
  drill?: { link: ExamLink; count: number } | null
  again: ExamLink
}

function changeLine(t: Translate, change: number | null): string | null {
  if (change === null) return null
  if (change > 0) return t('exam.result.changeUp', { delta: change })
  if (change < 0) return t('exam.result.changeDown', { delta: -change })
  return t('exam.result.changeSame')
}

function levelLine(t: Translate, result: AttemptResult, hasRuler: boolean): string | null {
  if (result.attempt.mode !== 'mock' || result.attempt.skill !== null) return null
  const level = reachedLevel(result.level)
  if (level !== null) return t('exam.result.levelLine', { level })
  return hasRuler ? t('exam.result.levelNone') : null
}

export function ExamScoreSheet({ result, change, hasRuler, hasTray = false, trialScope, review, drill = null, again }: ExamScoreSheetProps) {
  const t = useT()
  const { attempt } = result
  const level = levelLine(t, result, hasRuler)
  const moved = changeLine(t, change)
  const timing = practiceTiming(attempt)
  const progress = attemptProgress(result.answeredCount, result.questionCount)
  const stats = [
    { label: t('exam.result.accuracy'), value: t('exam.overview.percent', { value: percent(result.correctCount, result.questionCount) }) },
    { label: t('exam.result.answered'), value: t('exam.result.answeredOf', { answered: progress.answered, total: progress.total }) },
    { label: t('exam.intro.durationLabel'), value: formatClock(result.durationMs) },
  ]
  return (
    <section aria-labelledby="exam-result-score" data-part="band" className={EXAM_STAGE_BAND}>
      <div
        className={cn(
          'flex flex-col gap-5 px-4 pt-4 md:px-10 md:pt-8 lg:flex-row lg:items-end lg:justify-between lg:gap-10',
          hasTray ? 'pb-8 md:pb-14' : 'pb-6 md:pb-8',
        )}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          {trialScope === null ? null : <Badge variant="secondary">{trialScope}</Badge>}
          <div data-part="band/head" className="flex flex-wrap items-center gap-2">
            <p data-part="band/meta" className="type-label break-keep text-balance text-muted-foreground">
              {t('exam.result.heading', { title: result.exam.title, scope: scopeLine(t, attempt.mode, attempt.skill) })}
            </p>
            {attempt.status === 'expired' ? <Badge variant="destructive">{t('exam.result.expired')}</Badge> : null}
          </div>
          <div className="flex flex-col items-start gap-1">
            <h1 id="exam-result-score" data-part="band/score" className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span data-part="band/score/num" className="type-score text-foreground">
                {result.totalScore}
              </span>
              <span className="type-heading text-muted-foreground">{t('exam.result.of', { max: result.maxScore })}</span>
            </h1>
            {level === null ? null : <p className="type-lead text-foreground">{level}</p>}
            {moved === null ? null : <p className="type-meta text-muted-foreground">{moved}</p>}
            {timing === null ? null : (
              <p data-part="band/timing" className="type-meta text-muted-foreground">
                {timing.overtimeMs > 0 ? t('exam.result.overtime', { time: formatClock(timing.overtimeMs) }) : t('exam.result.inTime')}
              </p>
            )}
          </div>
          <ActionGroup data-part="band/actions" className="pt-1">
            <AppLink {...review} data-part="band/actions/review" className={buttonVariants({ size: 'lg' })}>
              {t('exam.result.review')}
              <ChevronRightIcon data-icon="inline-end" aria-hidden="true" />
            </AppLink>
            {drill !== null && drill.count > 0 ? (
              <AppLink {...drill.link} data-part="band/actions/drill" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
                <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
                {t('exam.result.drillCta', { count: drill.count })}
              </AppLink>
            ) : null}
            <AppLink {...again} data-part="band/actions/again" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
              {t('exam.result.again')}
            </AppLink>
          </ActionGroup>
          {level === null || hasRuler ? null : <p className="type-meta text-muted-foreground">{t('exam.result.levelNote')}</p>}
        </div>
        <dl
          data-part="band/stats"
          className="grid shrink-0 grid-cols-3 gap-2 rounded-3xl border border-border bg-card p-3 large-type:max-sm:grid-cols-1 md:gap-3 md:p-4 lg:w-96"
        >
          {stats.map((stat) => (
            <div key={stat.label} className="flex min-w-0 flex-col-reverse gap-1">
              <dt className="type-meta text-muted-foreground">{stat.label}</dt>
              <dd className="type-item text-foreground tabular-nums">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
