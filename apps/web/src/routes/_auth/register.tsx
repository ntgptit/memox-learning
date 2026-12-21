import { createFileRoute } from '@tanstack/react-router'

import { parseNextSearch } from '@/features/auth'
import { SignUpScreen } from '@/features/auth/screens/sign-up-screen'

export const Route = createFileRoute('/_auth/register')({
  validateSearch: parseNextSearch,
  component: RegisterPage,
})

function RegisterPage() {
  return <SignUpScreen search={Route.useSearch()} />
}
