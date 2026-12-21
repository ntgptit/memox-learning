import { createFileRoute } from '@tanstack/react-router'

import { DeckFormScreen } from '@/features/decks/screens/deck-form-screen'

export const Route = createFileRoute('/_app/decks/new')({
  staticData: { nav: 'decks', form: true, title: 'deck.create.title' },
  validateSearch: (search: Record<string, unknown>): { parent?: string } => (typeof search.parent === 'string' && search.parent !== '' ? { parent: search.parent } : {}),
  component: CreateDeckPage,
})

function CreateDeckPage() {
  const { parent } = Route.useSearch()
  const navigate = Route.useNavigate()
  return <DeckFormScreen key={parent ?? ''} mode="create" parentId={parent ?? null} onSaved={(deckId) => void navigate({ to: '/decks/$deckId', params: { deckId } })} />
}
