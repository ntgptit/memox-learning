import { useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'

import { safeRedirectPath } from '../domain/auth-forms'
import type { SignInSearch } from '../domain/auth-search'
import { useAuth } from '../hooks/auth-context'
import { useGoogleSignIn } from '../hooks/use-google-sign-in'
import { useSignInForm } from '../hooks/use-sign-in-form'
import { AuthFrame } from '../ui/auth-frame'
import { SignInView } from '../ui/sign-in-view'

export function SignInScreen({ search }: { search: SignInSearch }) {
  const navigate = useNavigate()
  const { state } = useAuth()
  const destination = safeRedirectPath(search.next)
  const form = useSignInForm({ next: search.next, onSignedIn: () => undefined })
  const google = useGoogleSignIn(search.next)
  const signedIn = state.status === 'signedIn'
  useEffect(() => {
    if (signedIn) void navigate({ href: destination, replace: true })
  }, [signedIn, destination, navigate])
  if (signedIn) return null
  return (
    <AuthFrame>
      <SignInView
        control={form.control}
        next={search.next}
        callbackFailed={search.error === 'callback'}
        unavailable={form.unavailable || google.failed}
        pending={form.pending}
        lockout={form.lockout}
        errorText={form.errorText}
        emailError={form.emailError}
        passwordError={form.passwordError}
        unconfirmedEmail={form.unconfirmedEmail}
        resendPending={form.resendPending}
        resendErrorText={form.resendErrorText}
        resent={form.resent}
        resendSecondsLeft={form.resendSecondsLeft}
        onResendConfirmation={form.resend}
        onSubmit={form.submit}
        google={{ pending: google.pending, onStart: google.start }}
      />
    </AuthFrame>
  )
}
