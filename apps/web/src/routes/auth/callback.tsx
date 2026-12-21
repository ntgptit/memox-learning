import { createFileRoute } from '@tanstack/react-router'

import { parseCallbackSearch } from '@/features/auth'
import { AuthCallbackScreen } from '@/features/auth/screens/auth-callback-screen'

export const Route = createFileRoute('/auth/callback')({
  validateSearch: parseCallbackSearch,
  component: AuthCallbackPage,
})

function AuthCallbackPage() {
  return <AuthCallbackScreen search={Route.useSearch()} />
}
