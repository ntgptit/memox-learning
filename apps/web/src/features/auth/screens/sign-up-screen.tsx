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
        next={destination}
        unavailable={form.unavailable || google.failed}
        pending={form.pending}
        lockout={form.lockout}
        errorText={form.errorText}
        emailError={form.emailError}
        passwordError={form.passwordError}
        confirmationSentTo={form.confirmationSentTo}
        onUseDifferentEmail={form.forgetConfirmation}
        onSubmit={form.submit}
        google={{ pending: google.pending, onStart: google.start }}
      />
    </AuthFrame>
  )
}
