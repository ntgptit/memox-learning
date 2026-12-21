import { createFileRoute } from '@tanstack/react-router'

import { TrialExamProviders } from '@/features/exams'
import { ExamResultScreen } from '@/features/exams/screens/exam-result-screen'

export const Route = createFileRoute('/_app/teach/exams/$examId/trials/$attemptId/result')({
  staticData: { nav: 'myExams', title: 'exam.result.title' },
  component: TrialResultPage,
})

function TrialResultPage() {
  const { examId, attemptId } = Route.useParams()
  return (
    <TrialExamProviders examId={examId} site="teach">
      <ExamResultScreen key={attemptId} attemptId={attemptId} />
    </TrialExamProviders>
  )
}
