import { createFileRoute } from '@tanstack/react-router'

import { CuratedPreviewScreen } from '@/features/decks/screens/curated-preview-screen'

export const Route = createFileRoute('/_app/curated/$deckId')({
  staticData: { nav: 'library' },
  component: CuratedPreviewPage,
})

function CuratedPreviewPage() {
  const { deckId } = Route.useParams()
  return <CuratedPreviewScreen key={deckId} deckId={deckId} />
}
