import { createFileRoute } from '@tanstack/react-router'

import { DeckFormScreen } from '@/features/decks/screens/deck-form-screen'

export const Route = createFileRoute('/_app/decks/$deckId/edit')({
  staticData: { nav: 'decks', form: true, title: 'deck.edit.title' },
  component: EditDeckPage,
})

function EditDeckPage() {
  const { deckId } = Route.useParams()
  const navigate = Route.useNavigate()
  return <DeckFormScreen key={deckId} mode="edit" deckId={deckId} onSaved={(id) => void navigate({ to: '/decks/$deckId', params: { deckId: id } })} />
}
