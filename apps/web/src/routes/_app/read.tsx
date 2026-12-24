import { createFileRoute } from '@tanstack/react-router'

import { parseReadSearch } from '@/features/reading'
import { ReadingScreen } from '@/features/reading/screens/reading-screen'

export const Route = createFileRoute('/_app/read')({
  staticData: { nav: 'read' },
  validateSearch: parseReadSearch,
  component: ReadingScreen,
})
