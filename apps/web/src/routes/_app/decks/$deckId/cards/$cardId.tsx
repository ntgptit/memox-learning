import { createFileRoute } from '@tanstack/react-router'

import { parseDeckCardViewSearch } from '@/features/catalogue'
import { CardEditorScreen } from '@/features/cards/screens/card-editor-screen'

export const Route = createFileRoute('/_app/decks/$deckId/cards/$cardId')({
  staticData: { nav: 'decks', form: true, title: 'card.editScreen.editTitle' },
  validateSearch: parseDeckCardViewSearch,
  component: EditCardPage,
})

function EditCardPage() {
  const { deckId, cardId } = Route.useParams()
  const navigate = Route.useNavigate()
  return <CardEditorScreen deckId={deckId} cardId={cardId} onOpenDeck={(id) => void navigate({ to: '/decks/$deckId', params: { deckId: id } })} />
}
