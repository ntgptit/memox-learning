import { useCallback, useMemo } from 'react'

import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'

import type { ExamBackend } from '../data/exam-backend'
import { useExamRead } from '../hooks/use-exam-read'
import { useExamRoutes } from '../hooks/use-exam-routes'
import { ExamResultView } from '../ui/exam-result-view'
import { scopeLine } from '../ui/use-exam-text'

import { recentOfScope } from './exam-result-model'

const RECENT_BARS = 3

export function ExamResultScreen({ attemptId }: { attemptId: string }) {
  const t = useT()
  const online = useOnlineStatus()
  const routes = useExamRoutes()
  const read = useCallback(
    async (backend: ExamBackend) => {
      const result = await backend.getResult(attemptId)
      const overview = result.attempt.trial ? null : await backend.getOverview(result.attempt.examId).catch(() => null)
      return { result, overview }
    },
    [attemptId],
  )
  const { state, reload } = useExamRead(read, 'the result')
  const data = state.status === 'ready' ? state.value : null
  const recent = useMemo(() => {
    if (data === null || data.overview === null) return { points: [], change: null }
    const scope = data.result.attempt.skill ?? 'full'
    const trend = data.overview.scopes.find((candidate) => candidate.scope === scope)?.trend ?? []
    return recentOfScope(trend, attemptId, RECENT_BARS)
  }, [data, attemptId])
  const attempt = data?.result.attempt ?? null
  return (
    <ExamResultView
      status={state.status}
      online={online}
      onRetry={reload}
      result={data?.result ?? null}
      recent={recent}
      trialScope={attempt?.trial === true ? t('exam.trial.scope', { scope: scopeLine(t, attempt.mode, attempt.skill) }) : null}
      review={(search) => routes.review(attemptId, search)}
      drill={attempt?.trial === true || routes.drill === undefined ? null : routes.drill(attemptId)}
      again={attempt === null ? routes.fallback : routes.exam(attempt.examId, 'result')}
    />
  )
}
