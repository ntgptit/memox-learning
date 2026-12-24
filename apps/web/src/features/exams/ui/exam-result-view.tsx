import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { useT } from '@/shared/hooks/use-t'
import { BentoGrid, SectionSurface, StagePageShell } from '@/shared/ui'

import type { AttemptResult } from '../domain/exam-model'
import { levelRuler, weakestGroups, type OutcomeFilter } from '../domain/result-summary'
import type { ExamLink } from '../hooks/use-exam-routes'
import type { TrendPoint } from '../screens/exam-result-model'

import { ExamLoadError, ExamRowsSkeleton } from './exam-blocks'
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
      <StagePageShell
        surface="stage"
        launchState={status}
        ariaBusy={status === 'loading' || undefined}
        tone="exam"
        bandClassName="px-4 pt-4 pb-8 md:px-10 md:pt-8 md:pb-12"
        band={
          status === 'error' ? (
            <h1 className="type-display text-foreground">{t('exam.result.title')}</h1>
          ) : (
            <div aria-hidden="true" className="flex flex-col gap-3">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-14 w-40" />
              <Skeleton className="h-11 w-64" />
            </div>
          )
        }
        bodyClassName="gap-6 pt-6 md:pt-8"
      >
        <SectionSurface className="p-5 md:p-6">
          {status === 'error' ? (
            <ExamLoadError title="exam.result.errorTitle" online={online} onRetry={onRetry} />
          ) : (
            <ExamRowsSkeleton rows={4} label={t('common.loading')} />
          )}
        </SectionSurface>
      </StagePageShell>
    )
  }
  const { attempt } = result
  const wholeMock = attempt.mode === 'mock' && attempt.skill === null
  const ruler = wholeMock ? levelRuler(result.levelBands, result.totalScore, result.maxScore) : null
  const weak = weakestGroups(result.groups, result.questions, WEAK_GROUPS)
  const hasTray = result.sections.length > 0
  const missedCount = Math.max(0, result.questionCount - result.correctCount)
  const hasTiming = result.questions.some((question) => question.timeMs > 0)
  return (
    <StagePageShell
      surface="stage"
      launchState={status}
      tone="exam"
      bandClassName={hasTray ? 'px-4 pt-4 pb-6 md:px-10 md:pt-8 md:pb-14' : 'px-4 pt-4 pb-6 md:px-10 md:pt-8 md:pb-8'}
      band={
        <ExamScoreSheet
          result={result}
          change={recent.change}
          hasRuler={ruler !== null}
          trialScope={trialScope}
          review={review()}
          drill={drill !== null && missedCount > 0 ? { link: drill, count: missedCount } : null}
          again={again}
        />
      }
      tray={hasTray ? <SectionScores sections={result.sections} /> : undefined}
      bodyClassName="gap-6 pt-8 md:pt-10"
    >
      <div data-part="analysis" className="flex flex-col gap-6">
        {result.isCurrentVersion ? null : (
          <Alert>
            <AlertDescription>{t('exam.result.olderVersion', { version: result.version })}</AlertDescription>
          </Alert>
        )}
        <BentoGrid columns={2} stretchOddLast className="gap-6 md:grid-cols-1 lg:grid-cols-2 md:*:last:odd:col-span-1 lg:*:last:odd:col-span-2">
          {ruler === null ? null : <LevelRulerBlock ruler={ruler} />}
          {hasTiming ? <ExamTimePacing questions={result.questions} sectionBudgets={result.sectionBudgets} review={review} /> : null}
          <QuestionMap questions={result.questions} review={review} />
          {weak.length === 0 ? null : <WeakGroups groups={weak} />}
          {recent.points.length < 2 ? null : (
            <RecentAttempts points={recent.points} attemptId={attempt.id} hint={t('exam.result.recentHint', { scope: scopeName(t, attempt.skill ?? 'full') })} />
          )}
        </BentoGrid>
      </div>
    </StagePageShell>
  )
}
