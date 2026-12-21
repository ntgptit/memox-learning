import { createFileRoute } from '@tanstack/react-router'
import { useCallback } from 'react'

import { TrialExamProviders, type ExamRoutes } from '@/features/exams'
import { ExamAttemptScreen } from '@/features/exams/screens/exam-attempt-screen'

type ExamLink = ReturnType<ExamRoutes['result']>

export const Route = createFileRoute('/_app/teach/exams/$examId/trials/$attemptId/')({
  staticData: { immersive: true, focusFrame: true, nav: 'myExams' },
  component: TrialAttemptPage,
})

function TrialAttemptPage() {
  const { examId, attemptId } = Route.useParams()
  const navigate = Route.useNavigate()
  const go = useCallback((link: ExamLink, replace = false) => void navigate({ ...(link as object), replace } as never), [navigate])
  return (
    <TrialExamProviders examId={examId} site="teach">
      <ExamAttemptScreen key={attemptId} attemptId={attemptId} onNavigate={go} />
    </TrialExamProviders>
  )
}
