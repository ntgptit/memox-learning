import { createFileRoute } from '@tanstack/react-router'

import { MyClassScreen } from '@/features/classes/screens/my-class-screen'

export const Route = createFileRoute('/_app/classes/$classId')({
  staticData: { nav: 'myClasses' },
  component: MyClassPage,
})

function MyClassPage() {
  const { classId } = Route.useParams()
  const navigate = Route.useNavigate()
  return <MyClassScreen classId={classId} onLeft={() => void navigate({ to: '/classes', replace: true })} />
}
