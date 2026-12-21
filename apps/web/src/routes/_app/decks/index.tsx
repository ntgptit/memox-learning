import { createFileRoute } from '@tanstack/react-router'

import { DeckListScreen } from '@/features/decks/screens/deck-list-screen'

export const Route = createFileRoute('/_app/decks/')({
  staticData: { nav: 'decks' },
  component: DeckListScreen,
})
