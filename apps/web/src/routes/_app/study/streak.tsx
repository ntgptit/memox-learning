import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_app/study/streak')({
  staticData: { nav: 'streak' },
  beforeLoad: () => {
    throw redirect({ to: '/stats/streak', replace: true })
  },
})
