import { useMemo, type ReactNode } from 'react'

import { ExamBackendContext, useServerExamBackend } from './use-exam-backend'
import { ExamRoutesContext, trialExamRoutes, type TrialSite } from './use-exam-routes'

export function TrialExamProviders({ examId, site = 'admin', children }: { examId: string; site?: TrialSite; children: ReactNode }) {
  const routes = useMemo(() => trialExamRoutes(examId, site), [examId, site])
  const backend = useServerExamBackend()
  return (
    <ExamRoutesContext value={routes}>
      <ExamBackendContext value={backend}>{children}</ExamBackendContext>
    </ExamRoutesContext>
  )
}
