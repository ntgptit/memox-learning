import { createFileRoute } from '@tanstack/react-router'

import { DEFAULT_DECK_CARD_SORT, parseDeckCardViewSearch } from '@/features/catalogue'
import { DeckDetailScreen } from '@/features/decks/screens/deck-detail-screen'

export const Route = createFileRoute('/_app/decks/$deckId/')({
  staticData: { nav: 'decks', title: 'deck.home.title' },
  validateSearch: parseDeckCardViewSearch,
  component: DeckPage,
})

function DeckPage() {
  const { deckId } = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <DeckDetailScreen
      key={deckId}
      deckId={deckId}
      filter={search.filter ?? null}
      sort={search.sort ?? DEFAULT_DECK_CARD_SORT}
      onViewChange={(view) => void navigate({ search: parseDeckCardViewSearch({ filter: view.filter ?? undefined, sort: view.sort }), replace: true, resetScroll: false })}
      onDeleted={() => void navigate({ to: '/decks' })}
      onLearn={() => void navigate({ to: '/decks/$deckId/learn', params: { deckId }, search: { session: 'restart' } })}
    />
  )
}
