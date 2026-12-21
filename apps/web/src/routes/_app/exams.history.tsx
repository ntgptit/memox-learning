import { createFileRoute } from '@tanstack/react-router'

import { ExamHistoryScreen } from '@/features/exams/screens/exam-history-screen'

export const Route = createFileRoute('/_app/exams/history')({
  staticData: { nav: 'examHistory' },
  validateSearch: (search: Record<string, unknown>): { format?: string } => (typeof search.format === 'string' && search.format !== '' ? { format: search.format } : {}),
  component: ExamHistoryPage,
})

function ExamHistoryPage() {
  const { format } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <ExamHistoryScreen
      formatId={format ?? null}
      onFormatChange={(formatId) => void navigate({ search: { format: formatId }, replace: true, resetScroll: false })}
    />
  )
}
