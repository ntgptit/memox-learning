import { createFileRoute } from '@tanstack/react-router'

import { TeacherBuilderSite } from '@/features/classes'
import { AuthoringScreen } from '@/features/exams/screens/authoring-screen'

export const Route = createFileRoute('/_app/teach/exams/$examId/')({
  staticData: { nav: 'myExams', title: 'exam.authoring.pageTitle' },
  component: AuthoringPage,
})

function AuthoringPage() {
  const { examId } = Route.useParams()
  const navigate = Route.useNavigate()
  const toList = () => void navigate({ to: '/teach/exams' })
  return (
    <TeacherBuilderSite>
      <AuthoringScreen key={examId} examId={examId} onDeleted={toList} onBack={toList} />
    </TeacherBuilderSite>
  )
}
