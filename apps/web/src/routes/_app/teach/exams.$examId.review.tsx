import { createFileRoute } from '@tanstack/react-router'

import { AuthoringReviewScreen } from '@/features/exams/screens/authoring-review-screen'

function validateSearch(search: Record<string, unknown>): { version?: string } {
  return typeof search['version'] === 'string' && search['version'] !== '' ? { version: search['version'] } : {}
}

export const Route = createFileRoute('/_app/teach/exams/$examId/review')({
  staticData: { nav: 'myExams', title: 'exam.authoring.reviewPageTitle' },
  validateSearch,
  component: ReviewPage,
})

function ReviewPage() {
  const { examId } = Route.useParams()
  const { version } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <AuthoringReviewScreen
      key={examId}
      examId={examId}
      versionId={version ?? null}
      onVersionChange={(versionId) => void navigate({ search: versionId === null ? {} : { version: versionId }, replace: true, resetScroll: false })}
      back={{ to: '/teach/exams/$examId', params: { examId } }}
    />
  )
}
