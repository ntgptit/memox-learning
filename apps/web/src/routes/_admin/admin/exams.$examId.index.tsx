import { createFileRoute } from '@tanstack/react-router'

import { AuthoringScreen } from '@/features/exams/screens/authoring-screen'

export const Route = createFileRoute('/_admin/admin/exams/$examId/')({
  staticData: { title: 'exam.authoring.pageTitle' },
  validateSearch: (search: Record<string, unknown>): { write?: boolean } => (search.write === true || search.write === 'true' ? { write: true } : {}),
  component: AuthoringPage,
})

function AuthoringPage() {
  const { examId } = Route.useParams()
  const { write } = Route.useSearch()
  const navigate = Route.useNavigate()
  const toList = () => void navigate({ to: '/admin/exams' })
  return <AuthoringScreen key={examId} examId={examId} writeFirst={write === true} onDeleted={toList} onBack={toList} back={{ link: { to: '/admin/exams' }, label: 'admin.exams.title' }} />
}
