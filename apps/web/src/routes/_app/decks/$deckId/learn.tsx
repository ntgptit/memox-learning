import { createFileRoute } from '@tanstack/react-router'

import { LearnScreen } from '@/features/study/screens/learn-screen'

type ResumeSearch = { session?: 'continue' | 'restart' }

const resumeSearch = (search: Record<string, unknown>): ResumeSearch =>
  search.session === 'continue' || search.session === 'restart' ? { session: search.session } : {}

export const Route = createFileRoute('/_app/decks/$deckId/learn')({
  validateSearch: resumeSearch,
  staticData: { immersive: true, nav: 'decks' },
  component: DeckLearnPage,
})

function DeckLearnPage() {
  const { deckId } = Route.useParams()
  const { session } = Route.useSearch()
  return <LearnScreen key={session ?? 'ask'} scope={deckId} resumeChoice={session} />
}
