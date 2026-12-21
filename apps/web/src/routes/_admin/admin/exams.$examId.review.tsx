import { createFileRoute } from '@tanstack/react-router'

import { validateExamReviewSearch, withReviewVersion } from '@/app/admin/exam-review-search'
import { AuthoringReviewScreen } from '@/features/exams/screens/authoring-review-screen'

export const Route = createFileRoute('/_admin/admin/exams/$examId/review')({
  staticData: { title: 'exam.authoring.reviewPageTitle' },
  validateSearch: validateExamReviewSearch,
  component: ReviewPage,
})

function ReviewPage() {
  const { examId } = Route.useParams()
  const search = Route.useSearch()
  const { version, q } = search
  const navigate = Route.useNavigate()
  return (
    <AuthoringReviewScreen
      key={examId}
      examId={examId}
      versionId={version ?? null}
      startAt={q}
      adminSite
      onVersionChange={(versionId) => void navigate({ search: withReviewVersion(search, versionId), replace: true, resetScroll: false })}
      back={{ to: '/admin/exams/$examId', params: { examId } }}
    />
  )
}
