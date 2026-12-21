import { createFileRoute } from '@tanstack/react-router'

import { validateExamsSearch } from '@/app/admin/table-searches'
import { ExamsScreen } from '@/features/exam-authoring/screens/exams-screen'

export const Route = createFileRoute('/_admin/admin/exams/')({
  validateSearch: validateExamsSearch,
  component: ExamsPage,
})

function ExamsPage() {
  const navigate = Route.useNavigate()
  return <ExamsScreen onCreated={(examId, write) => void navigate({ to: '/admin/exams/$examId', params: { examId }, search: write ? { write: true } : {} })} />
}
