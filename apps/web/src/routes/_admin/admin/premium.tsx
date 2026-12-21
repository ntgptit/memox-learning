import { createFileRoute } from '@tanstack/react-router'

import { CoinPlansScreen } from '@/features/wallet/screens/coin-plans-screen'

export const Route = createFileRoute('/_admin/admin/premium')({
  component: CoinPlansScreen,
})
