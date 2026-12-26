import { useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'

import { safeRedirectPath } from '../domain/auth-forms'
import type { NextSearch } from '../domain/auth-search'
import { useAuth } from '../hooks/auth-context'
import { useGoogleSignIn } from '../hooks/use-google-sign-in'
import { useSignUpForm } from '../hooks/use-sign-up-form'
import { AuthFrame } from '../ui/auth-frame'
import { SignUpView } from '../ui/sign-up-view'

export function SignUpScreen({ search }: { search: NextSearch }) {
  const navigate = useNavigate()
  const { state } = useAuth()
  const destination = safeRedirectPath(search.next)
  const form = useSignUpForm({ next: destination, onSignedUp: () => undefined })
  const google = useGoogleSignIn(destination)
  const leave = state.status === 'signedIn' && form.confirmationSentTo === null
  useEffect(() => {
    if (leave) void navigate({ href: destination, replace: true })
  }, [leave, destination, navigate])
  if (leave) return null
  return (
    <AuthFrame>
      <SignUpView
        control={form.control}
        otpControl={form.otpControl}
        next={destination}
        unavailable={form.unavailable || google.failed}
        pending={form.pending}
        resendPending={form.resendPending}
        otpPending={form.otpPending}
        lockout={form.lockout}
        errorText={form.errorText}
        confirmationErrorText={form.confirmationErrorText}
        emailError={form.emailError}
        passwordError={form.passwordError}
        otpError={form.otpError}
        confirmationSentTo={form.confirmationSentTo}
        resent={form.resent}
        resendSecondsLeft={form.resendSecondsLeft}
        onResend={form.resend}
        onSubmitOtp={form.submitOtp}
        onUseDifferentEmail={form.forgetConfirmation}
        onSubmit={form.submit}
        google={{ pending: google.pending, onStart: google.start }}
      />
    </AuthFrame>
  )
}
