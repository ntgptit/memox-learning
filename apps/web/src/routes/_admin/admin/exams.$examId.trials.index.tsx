import { createFileRoute } from '@tanstack/react-router'

import { TrialExamProviders } from '@/features/exams'
import { ExamTrialsScreen } from '@/features/exams/screens/exam-trials-screen'

export const Route = createFileRoute('/_admin/admin/exams/$examId/trials/')({
  staticData: { title: 'exam.trial.heading' },
  component: TrialsPage,
})

function TrialsPage() {
  const { examId } = Route.useParams()
  const navigate = Route.useNavigate()
  return (
    <TrialExamProviders examId={examId} site="admin">
      <ExamTrialsScreen
        key={examId}
        examId={examId}
        back={{ to: '/admin/exams/$examId', params: { examId } }}
        onStarted={(attemptId) => void navigate({ to: '/admin/exams/$examId/trials/$attemptId', params: { examId, attemptId } })}
      />
    </TrialExamProviders>
  )
}
