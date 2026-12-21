import { createFileRoute } from '@tanstack/react-router'

import { parseSignInSearch } from '@/features/auth'
import { SignInScreen } from '@/features/auth/screens/sign-in-screen'

export const Route = createFileRoute('/_auth/login')({
  validateSearch: parseSignInSearch,
  component: LoginPage,
})

function LoginPage() {
  return <SignInScreen search={Route.useSearch()} />
}
