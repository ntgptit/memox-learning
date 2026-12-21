import { createFileRoute } from '@tanstack/react-router'

import { AssignmentResultsScreen } from '@/features/classes/screens/assignment-results-screen'

export const Route = createFileRoute('/_app/teach/classes/$classId_/assignments/$assignmentId')({
  staticData: { nav: 'classes', title: 'class.results.title' },
  component: AssignmentResultsPage,
})

function AssignmentResultsPage() {
  const { classId, assignmentId } = Route.useParams()
  return <AssignmentResultsScreen classId={classId} assignmentId={assignmentId} />
}
