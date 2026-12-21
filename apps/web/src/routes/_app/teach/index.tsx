import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/_app/teach/')({
  staticData: { nav: 'classes' },
  beforeLoad: () => {
    throw redirect({ to: '/teach/classes', replace: true })
  },
})
