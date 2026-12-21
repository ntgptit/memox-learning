import { createFileRoute } from '@tanstack/react-router'

import { JoinByLinkScreen } from '@/features/classes/screens/join-by-link-screen'
import { useGoBack } from '@/shared/hooks/use-go-back'

export const Route = createFileRoute('/_app/join/$token')({
  staticData: { nav: 'myClasses', form: true, title: 'class.link.bar' },
  component: JoinByLinkPage,
})

function JoinByLinkPage() {
  const { token } = Route.useParams()
  const navigate = Route.useNavigate()
  const goBack = useGoBack()
  return (
    <JoinByLinkScreen
      token={token}
      onJoined={(joined) => void navigate({ to: '/classes/$classId', params: { classId: joined.id }, replace: true })}
      onLater={() => goBack({ to: '/classes' })}
    />
  )
}
