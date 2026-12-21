import { useNavigate } from '@tanstack/react-router'

import { useResetPasswordForm } from '../hooks/use-reset-password-form'
import { AuthFrame } from '../ui/auth-frame'
import { ResetPasswordView } from '../ui/reset-password-view'

export function ResetPasswordScreen() {
  const navigate = useNavigate()
  const form = useResetPasswordForm(() => void navigate({ to: '/', replace: true }))
  return (
    <AuthFrame>
      <ResetPasswordView
        control={form.control}
        session={form.session}
        pending={form.pending}
        errorText={form.errorText}
        passwordError={form.passwordError}
        confirmError={form.confirmError}
        onSubmit={form.submit}
      />
    </AuthFrame>
  )
}
