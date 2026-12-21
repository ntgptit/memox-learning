import { createFileRoute, useNavigate } from '@tanstack/react-router'

import { CuratedDeckScreen } from '@/features/content/screens/curated-deck-screen'

function CuratedDeckPage() {
  const { deckId } = Route.useParams()
  const navigate = useNavigate()
  const leave = (parentId: string | null) => void (parentId === null ? navigate({ to: '/admin/content/decks' }) : navigate({ to: '/admin/content/decks/$deckId', params: { deckId: parentId } }))
  return <CuratedDeckScreen key={deckId} deckId={deckId} onLeave={leave} />
}

export const Route = createFileRoute('/_admin/admin/content/decks/$deckId')({
  component: CuratedDeckPage,
})
