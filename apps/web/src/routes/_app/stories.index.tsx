import { createFileRoute } from '@tanstack/react-router'

import { parseCatalogueSearch } from '@/features/stories'
import { StoriesScreen } from '@/features/stories/screens/stories-screen'

export const Route = createFileRoute('/_app/stories/')({
  staticData: { nav: 'stories' },
  validateSearch: parseCatalogueSearch,
  component: StoriesScreen,
})
