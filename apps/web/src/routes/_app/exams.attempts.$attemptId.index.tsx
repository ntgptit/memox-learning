import { createFileRoute } from '@tanstack/react-router'
import { useCallback } from 'react'

import type { ExamRoutes } from '@/features/exams'
import { ExamAttemptScreen } from '@/features/exams/screens/exam-attempt-screen'

export const Route = createFileRoute('/_app/exams/attempts/$attemptId/')({
  staticData: { immersive: true, focusFrame: true, nav: 'exams' },
  component: ExamAttemptPage,
})

type ExamLink = ReturnType<ExamRoutes['result']>

function ExamAttemptPage() {
  const { attemptId } = Route.useParams()
  const navigate = Route.useNavigate()
  const go = useCallback((link: ExamLink, replace = false) => void navigate({ ...(link as object), replace } as never), [navigate])
  return <ExamAttemptScreen key={attemptId} attemptId={attemptId} onNavigate={go} />
}
