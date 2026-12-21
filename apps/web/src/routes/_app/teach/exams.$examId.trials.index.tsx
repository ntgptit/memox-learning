import { createFileRoute } from '@tanstack/react-router'

import { TrialExamProviders } from '@/features/exams'
import { ExamTrialsScreen } from '@/features/exams/screens/exam-trials-screen'

export const Route = createFileRoute('/_app/teach/exams/$examId/trials/')({
  staticData: { nav: 'myExams', title: 'exam.trial.heading' },
  component: TrialsPage,
})

function TrialsPage() {
  const { examId } = Route.useParams()
  const navigate = Route.useNavigate()
  return (
    <TrialExamProviders examId={examId} site="teach">
      <ExamTrialsScreen
        key={examId}
        examId={examId}
        back={{ to: '/teach/exams/$examId', params: { examId } }}
        onStarted={(attemptId) => void navigate({ to: '/teach/exams/$examId/trials/$attemptId', params: { examId, attemptId } })}
      />
    </TrialExamProviders>
  )
}
