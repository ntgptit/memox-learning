import { createFileRoute } from '@tanstack/react-router'

import { REVIEW_FILTERS, TrialExamProviders, type ReviewFilter } from '@/features/exams'
import { ExamReviewScreen } from '@/features/exams/screens/exam-review-screen'

export const Route = createFileRoute('/_admin/admin/exams/$examId/trials/$attemptId/review')({
  staticData: { title: 'exam.review.pageTitle' },
  validateSearch: (search: Record<string, unknown>): { q?: number; filter?: ReviewFilter } => {
    const q = typeof search.q === 'number' && Number.isInteger(search.q) && search.q > 0 ? search.q : undefined
    const filter = REVIEW_FILTERS.find((candidate) => candidate === search.filter)
    return { ...(q === undefined ? {} : { q }), ...(filter === undefined || filter === 'all' ? {} : { filter }) }
  },
  component: TrialReviewPage,
})

function TrialReviewPage() {
  const { examId, attemptId } = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <TrialExamProviders examId={examId} site="admin">
      <ExamReviewScreen
        contained
        key={attemptId}
        attemptId={attemptId}
        q={search.q}
        filter={search.filter ?? 'all'}
        onPlace={(place) => void navigate({ search: { ...(place.q === undefined ? {} : { q: place.q }), ...(place.filter === 'all' ? {} : { filter: place.filter }) }, replace: true })}
      />
    </TrialExamProviders>
  )
}
