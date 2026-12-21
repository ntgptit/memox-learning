import { createFileRoute } from '@tanstack/react-router'

import { ForgotPasswordScreen } from '@/features/auth/screens/forgot-password-screen'

export const Route = createFileRoute('/_auth/forgot-password')({
  component: ForgotPasswordScreen,
})
