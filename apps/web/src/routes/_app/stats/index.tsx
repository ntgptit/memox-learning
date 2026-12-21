import { createFileRoute } from '@tanstack/react-router'

import { StatsScreen } from '@/features/stats/screens/stats-screen'

export const Route = createFileRoute('/_app/stats/')({
  staticData: { nav: 'stats' },
  component: StatsScreen,
})
