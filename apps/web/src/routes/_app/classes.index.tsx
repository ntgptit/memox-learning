import { createFileRoute } from '@tanstack/react-router'

import { MyClassesScreen } from '@/features/classes/screens/my-classes-screen'

export const Route = createFileRoute('/_app/classes/')({
  staticData: { nav: 'myClasses' },
  validateSearch: (search: Record<string, unknown>): { join?: true } => (search.join === true || search.join === 'true' || search.join === 1 ? { join: true } : {}),
  component: MyClassesPage,
})

function MyClassesPage() {
  const { join } = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <MyClassesScreen
      joinOpen={join === true}
      onJoinOpenChange={(open) => void navigate({ search: open ? { join: true } : {}, replace: true, resetScroll: false })}
      onJoined={(joined) => void navigate({ to: '/classes/$classId', params: { classId: joined.id } })}
    />
  )
}
