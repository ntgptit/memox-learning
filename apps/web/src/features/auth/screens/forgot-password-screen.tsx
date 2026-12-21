import { useForgotPasswordForm } from '../hooks/use-forgot-password-form'
import { AuthFrame } from '../ui/auth-frame'
import { ForgotPasswordView } from '../ui/forgot-password-view'

export function ForgotPasswordScreen() {
  const form = useForgotPasswordForm()
  return (
    <AuthFrame>
      <ForgotPasswordView
        control={form.control}
        unavailable={form.unavailable}
        pending={form.pending}
        lockout={form.lockout}
        errorText={form.errorText}
        emailError={form.emailError}
        sentTo={form.sentTo}
        resent={form.resent}
        secondsLeft={form.secondsLeft}
        onSubmit={form.submit}
        onResend={form.resend}
        onUseDifferentEmail={form.useDifferentEmail}
      />
    </AuthFrame>
  )
}
