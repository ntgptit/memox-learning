import { createFileRoute } from '@tanstack/react-router'

import { TeachExamsScreen } from '@/features/classes/screens/teach-exams-screen'

export const Route = createFileRoute('/_app/teach/exams/')({
  staticData: { nav: 'myExams' },
  component: TeachExamsPage,
})

function TeachExamsPage() {
  const navigate = Route.useNavigate()
  return <TeachExamsScreen onCreated={(examId) => void navigate({ to: '/teach/exams/$examId', params: { examId } })} />
}
