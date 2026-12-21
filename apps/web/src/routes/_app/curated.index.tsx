import { createFileRoute } from '@tanstack/react-router'

import { CuratedLibraryScreen } from '@/features/decks/screens/curated-library-screen'

export const Route = createFileRoute('/_app/curated/')({
  staticData: { nav: 'library' },
  component: CuratedLibraryScreen,
})
