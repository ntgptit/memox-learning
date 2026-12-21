import { createFileRoute } from '@tanstack/react-router'

import { ExamListScreen } from '@/features/exams/screens/exam-list-screen'
import type { ExamKind } from '@/features/exams'

export const Route = createFileRoute('/_app/exams/formats/$formatId')({
  staticData: { nav: 'exams' },
  validateSearch: (search: Record<string, unknown>): { tab?: ExamKind } => (search.tab === 'practice' ? { tab: 'practice' } : {}),
  component: ExamFormatPage,
})

function ExamFormatPage() {
  const { formatId } = Route.useParams()
  const { tab } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <ExamListScreen
      key={formatId}
      formatId={formatId}
      kind={tab ?? 'test'}
      onKindChange={(kind) => void navigate({ search: kind === 'practice' ? { tab: 'practice' } : {}, replace: true, resetScroll: false })}
    />
  )
}
