import { createFileRoute } from '@tanstack/react-router'

import { AutoPlayScreen } from '@/features/autoplay/screens/auto-play-screen'

export const Route = createFileRoute('/_app/decks/$deckId/auto-play')({
  staticData: { immersive: true, nav: 'decks' },
  component: DeckAutoPlayPage,
})

function DeckAutoPlayPage() {
  const { deckId } = Route.useParams()
  return <AutoPlayScreen deckId={deckId} />
}
