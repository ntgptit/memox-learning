import { createFileRoute } from '@tanstack/react-router'

import { StreakScreen } from '@/features/stats/screens/streak-screen'

export const Route = createFileRoute('/_app/stats/streak')({
  staticData: { nav: 'streak' },
  component: StreakScreen,
})
