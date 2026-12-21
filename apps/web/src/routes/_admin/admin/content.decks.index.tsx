import { createFileRoute, useNavigate } from '@tanstack/react-router'

import { validateDecksSearch } from '@/app/admin/table-searches'
import { CuratedDecksScreen } from '@/features/content/screens/curated-decks-screen'

function CuratedDecksPage() {
  const navigate = useNavigate()
  return <CuratedDecksScreen onOpen={(deckId) => void navigate({ to: '/admin/content/decks/$deckId', params: { deckId } })} />
}

export const Route = createFileRoute('/_admin/admin/content/decks/')({
  validateSearch: validateDecksSearch,
  component: CuratedDecksPage,
})
