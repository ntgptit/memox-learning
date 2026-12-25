import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { cn } from '@/shared/lib/utils'
import { HUB_STAGE_BLOCK, HUB_STAGE_LIFT, HubStageWatermark } from '@/shared/ui'

import type { AttemptResult } from '../domain/exam-model'
import { levelRuler, weakestGroups, type OutcomeFilter } from '../domain/result-summary'
import type { ExamLink } from '../hooks/use-exam-routes'
import type { TrendPoint } from '../screens/exam-result-model'

import { EXAM_FLAT_COLUMN, EXAM_FLAT_SHELL, ExamLoadError, ExamRowsSkeleton } from './exam-blocks'
import { QuestionMap } from './exam-question-map'
import { LevelRulerBlock, RecentAttempts, SectionScores, WeakGroups } from './exam-result-parts'
import { ExamScoreSheet } from './exam-score-sheet'
import { ExamTimePacing } from './exam-time-pacing'
import { scopeName } from './use-exam-text'

const WEAK_GROUPS = 5

export interface ExamResultViewProps {
  status: 'loading' | 'error' | 'ready'
  online: boolean
  onRetry: () => void
  result: AttemptResult | null
  recent: { points: readonly TrendPoint[]; change: number | null }
  trialScope: string | null
  review: (search?: { q?: number; filter?: OutcomeFilter }) => ExamLink
  drill?: ExamLink | null
  again: ExamLink
}

export function ExamResultView({ status, online, onRetry, result, recent, trialScope, review, drill = null, again }: ExamResultViewProps) {
  const t = useT()
  if (status !== 'ready' || result === null) {
    return (
      <div data-launch-state={status} aria-busy={status === 'loading' || undefined} className={EXAM_FLAT_SHELL}>
        <div className={cn(EXAM_FLAT_COLUMN, 'gap-10 md:pt-5')}>
          <div className={HUB_STAGE_LIFT}>
            <section data-part="band" className={cn(HUB_STAGE_BLOCK, 'bg-stage-exam')}>
              <HubStageWatermark />
              <div className="relative col-span-full px-5 py-5 md:px-10 md:py-8">
                {status === 'error' ? (
                  <h1 className="type-title text-foreground md:type-display">{t('exam.result.title')}</h1>
                ) : (
                  <div aria-hidden="true" className="flex flex-col gap-3">
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-14 w-40" />
                    <Skeleton className="h-11 w-64" />
                  </div>
                )}
              </div>
            </section>
          </div>
          {status === 'error' ? (
            <ExamLoadError title="exam.result.errorTitle" online={online} onRetry={onRetry} />
          ) : (
            <ExamRowsSkeleton rows={4} label={t('common.loading')} />
          )}
        </div>
      </div>
    )
  }
  const { attempt } = result
  const wholeMock = attempt.mode === 'mock' && attempt.skill === null
  const ruler = wholeMock ? levelRuler(result.levelBands, result.totalScore, result.maxScore) : null
  const weak = weakestGroups(result.groups, result.questions, WEAK_GROUPS)
  const missedCount = Math.max(0, result.questionCount - result.correctCount)
  const hasTiming = result.questions.some((question) => question.timeMs > 0)
  return (
    <div data-launch-state={status} className={EXAM_FLAT_SHELL}>
      <div className={cn(EXAM_FLAT_COLUMN, 'gap-10 md:pt-5')}>
        <div className={HUB_STAGE_LIFT}>
          <section aria-labelledby="exam-result-score" data-part="band" className={cn(HUB_STAGE_BLOCK, 'bg-stage-exam')}>
            <HubStageWatermark />
            <ExamScoreSheet
              result={result}
              change={recent.change}
              hasRuler={ruler !== null}
              trialScope={trialScope}
              review={review()}
              drill={drill !== null && missedCount > 0 ? { link: drill, count: missedCount } : null}
              again={again}
            />
          </section>
        </div>

        <SectionScores sections={result.sections} />

        <div data-part="analysis" className="flex flex-col gap-10">
          {result.isCurrentVersion ? null : (
            <Alert>
              <AlertDescription>{t('exam.result.olderVersion', { version: result.version })}</AlertDescription>
            </Alert>
          )}
          <div className="grid gap-10 lg:grid-cols-2 lg:*:last:odd:col-span-2">
            {ruler === null ? null : <LevelRulerBlock ruler={ruler} />}
            {hasTiming ? <ExamTimePacing questions={result.questions} sectionBudgets={result.sectionBudgets} review={review} /> : null}
            <QuestionMap questions={result.questions} review={review} />
            {weak.length === 0 ? null : <WeakGroups groups={weak} />}
            {recent.points.length < 2 ? null : (
              <RecentAttempts points={recent.points} attemptId={attempt.id} hint={t('exam.result.recentHint', { scope: scopeName(t, attempt.skill ?? 'full') })} />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
