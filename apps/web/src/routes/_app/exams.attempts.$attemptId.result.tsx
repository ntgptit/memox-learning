import { createFileRoute } from '@tanstack/react-router'

import { ExamResultScreen } from '@/features/exams/screens/exam-result-screen'

export const Route = createFileRoute('/_app/exams/attempts/$attemptId/result')({
  staticData: { nav: 'exams', title: 'exam.result.title' },
  component: ExamResultPage,
})

function ExamResultPage() {
  const { attemptId } = Route.useParams()
  return <ExamResultScreen key={attemptId} attemptId={attemptId} />
}
