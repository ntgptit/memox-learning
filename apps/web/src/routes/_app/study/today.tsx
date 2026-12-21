import { createFileRoute } from '@tanstack/react-router'

import { TodayScreen } from '@/features/study/screens/today-screen'

export const Route = createFileRoute('/_app/study/today')({
  staticData: { nav: 'home', title: 'today.title' },
  component: TodayScreen,
})
