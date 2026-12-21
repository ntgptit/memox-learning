import { createFileRoute } from '@tanstack/react-router'

import { CardEditorScreen } from '@/features/cards/screens/card-editor-screen'

export const Route = createFileRoute('/_app/decks/$deckId/cards/new')({
  staticData: { nav: 'decks', form: true, title: 'card.editScreen.addTitle' },
  component: NewCardPage,
})

function NewCardPage() {
  const { deckId } = Route.useParams()
  const navigate = Route.useNavigate()
  return <CardEditorScreen deckId={deckId} cardId={null} onOpenDeck={(id) => void navigate({ to: '/decks/$deckId', params: { deckId: id } })} />
}
