import { createFileRoute } from '@tanstack/react-router'

import { TeachClassScreen } from '@/features/classes/screens/teach-class-screen'
import { listAssignableExams } from '@/features/exams'

export const Route = createFileRoute('/_app/teach/classes/$classId')({
  staticData: { nav: 'classes' },
  component: TeachClassPage,
})

function TeachClassPage() {
  const { classId } = Route.useParams()
  return <TeachClassScreen classId={classId} readExams={listAssignableExams} />
}
