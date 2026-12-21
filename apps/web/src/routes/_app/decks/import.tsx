import { createFileRoute } from '@tanstack/react-router'

import { ImportScreen } from '@/features/import/screens/import-screen'

export const Route = createFileRoute('/_app/decks/import')({
  staticData: { nav: 'import', form: true, title: 'import.title' },
  component: ImportPage,
})

function ImportPage() {
  const navigate = Route.useNavigate()
  return <ImportScreen onImported={(deckId) => void navigate({ to: '/decks/$deckId', params: { deckId } })} />
}
