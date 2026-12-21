import { createFileRoute } from '@tanstack/react-router'

import { ExamArenaScreen } from '@/features/exams/screens/exam-arena-screen'

interface ArenaSearch {
  eventId?: string
}

export const Route = createFileRoute('/_app/exams/arena')({
  staticData: { nav: 'exams', title: 'exam.arena.title' },
  validateSearch: (search: Record<string, unknown>): ArenaSearch => ({
    eventId: typeof search.eventId === 'string' && search.eventId.trim() !== '' ? search.eventId.trim() : undefined,
  }),
  component: ExamArenaPage,
})

function ExamArenaPage() {
  const { eventId } = Route.useSearch()
  return <ExamArenaScreen initialEventId={eventId ?? null} />
}
