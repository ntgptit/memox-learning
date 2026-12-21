import { createFileRoute, useNavigate } from '@tanstack/react-router'

import { UserDetailScreen } from '@/features/accounts/screens/user-detail-screen'
import { UserCoinsSection } from '@/features/wallet/screens/user-coins-section'

function UserDetailPage() {
  const { userId } = Route.useParams()
  const navigate = useNavigate()
  return (
    <UserDetailScreen
      userId={userId}
      onDeleted={() => void navigate({ to: '/admin/users' })}
      coins={(rights) => <UserCoinsSection userId={userId} canAdjustCoins={rights.adjustCoins} canGrantPremium={rights.grantPremium} />}
    />
  )
}

export const Route = createFileRoute('/_admin/admin/users/$userId')({
  component: UserDetailPage,
})
