import { createFileRoute, Navigate } from '@tanstack/react-router'

import { useTeachingAccess } from '@/features/classes'
import { TeachingClassesScreen } from '@/features/classes/screens/teaching-classes-screen'

export const Route = createFileRoute('/_app/teach/classes/')({
  staticData: { nav: 'classes' },
  component: TeachingClassesPage,
})

function TeachingClassesPage() {
  const access = useTeachingAccess()
  const navigate = Route.useNavigate()
  if (access.status === 'ready' && !access.canTeach) return <Navigate to="/study" replace />
  return <TeachingClassesScreen onCreated={(classId) => void navigate({ to: '/teach/classes/$classId', params: { classId } })} />
}
