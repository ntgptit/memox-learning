import { Alert, AlertDescription } from '@/components/ui/alert'
import { useT } from '@/shared/hooks/use-t'

import type { AttemptResult } from '../domain/exam-model'
import { levelRuler, weakestGroups, type OutcomeFilter } from '../domain/result-summary'
import type { ExamLink } from '../hooks/use-exam-routes'
import type { TrendPoint } from '../screens/exam-result-model'

import { EXAM_FLOAT_TRAY, EXAM_PAGE_SHELL, EXAM_STAGE_COLUMN, ExamFramedRowsSkeleton, ExamLoadError } from './exam-blocks'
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
      <div data-launch-state={status} className={EXAM_PAGE_SHELL}>
        <div className="mx-auto flex w-full max-w-312 flex-col gap-6 px-4 pt-6 md:px-6 md:pt-8">
          {status === 'error' ? (
            <ExamLoadError title="exam.result.errorTitle" online={online} onRetry={onRetry} />
          ) : (
            <ExamFramedRowsSkeleton count={4} label={t('common.loading')} />
          )}
        </div>
      </div>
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
    <div data-launch-state={status} className={EXAM_PAGE_SHELL}>
      <div className={EXAM_STAGE_COLUMN}>
        <ExamScoreSheet
          result={result}
          change={recent.change}
          hasRuler={ruler !== null}
          hasTray={hasTray}
          trialScope={trialScope}
          review={review()}
          drill={drill !== null && missedCount > 0 ? { link: drill, count: missedCount } : null}
          again={again}
        />
        {hasTray ? (
          <div className={EXAM_FLOAT_TRAY}>
            <SectionScores sections={result.sections} />
          </div>
        ) : null}
      </div>
      <div data-part="analysis" className="mx-auto flex w-full max-w-312 flex-col gap-6 px-4 pt-8 md:px-6 md:pt-10">
        {result.isCurrentVersion ? null : (
          <Alert>
            <AlertDescription>{t('exam.result.olderVersion', { version: result.version })}</AlertDescription>
          </Alert>
        )}
        <div className="grid gap-6 lg:grid-cols-2 lg:*:last:odd:col-span-2">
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
  )
}
