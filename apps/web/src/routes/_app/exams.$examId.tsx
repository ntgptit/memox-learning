import { createFileRoute } from '@tanstack/react-router'

import { ExamDetailScreen } from '@/features/exams/screens/exam-detail-screen'

const TABS = ['overview', 'history', 'words'] as const
type ExamTab = (typeof TABS)[number]

export const Route = createFileRoute('/_app/exams/$examId')({
  staticData: { nav: 'exams' },
  validateSearch: (search: Record<string, unknown>): { tab?: ExamTab; assignment?: string } => {
    const tab = TABS.find((candidate) => candidate === search.tab)
    return {
      ...(tab === undefined || tab === 'overview' ? {} : { tab }),
      ...(typeof search.assignment === 'string' && search.assignment !== '' ? { assignment: search.assignment } : {}),
    }
  },
  component: ExamPage,
})

function ExamPage() {
  const { examId } = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <ExamDetailScreen
      key={examId}
      examId={examId}
      tab={search.tab ?? 'overview'}
      onTabChange={(tab) => void navigate({ search: (previous) => ({ ...previous, tab: tab === 'overview' ? undefined : tab }), replace: true, resetScroll: false })}
      assignmentId={search.assignment ?? null}
      onStarted={(attemptId) => void navigate({ to: '/exams/attempts/$attemptId', params: { attemptId } })}
    />
  )
}
