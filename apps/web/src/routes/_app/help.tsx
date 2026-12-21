import { createFileRoute } from '@tanstack/react-router'

import { HelpScreen } from '@/features/help/screens/help-screen'

export const Route = createFileRoute('/_app/help')({
  staticData: { nav: 'help' },
  component: HelpScreen,
})
