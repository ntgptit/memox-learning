import { createFileRoute } from '@tanstack/react-router'

import { ExamDrillScreen } from '@/features/exams/screens/exam-drill-screen'

export const Route = createFileRoute('/_app/exams/attempts/$attemptId/drill')({
  staticData: { nav: 'exams', title: 'exam.drill.title' },
  component: ExamDrillPage,
})

function ExamDrillPage() {
  const { attemptId } = Route.useParams()
  return <ExamDrillScreen key={attemptId} attemptId={attemptId} />
}
