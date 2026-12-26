import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import { useCountdown } from '@/shared/hooks/use-countdown'

import type { AuthService } from '../data/auth-service'
import { isEmailNotConfirmedError, RESEND_COOLDOWN_SECONDS, retryAfterSeconds, safeRedirectPath, signInSchema, type SignInValues } from '../domain/auth-forms'
import { useAuth } from './auth-context'
import { useAuthAction } from './use-auth-action'
import { useAuthErrorText, useFieldErrorText } from './use-auth-error-text'
import { useLockout } from './use-lockout'

interface ResendInput {
  email: string
  next: string
}

const signIn = (service: AuthService, values: SignInValues) => service.signIn(values)
const resendConfirmation = (service: AuthService, input: ResendInput) => service.resendSignUpConfirmation(input.email, input.next)

export interface UseSignInFormInput {
  next?: string | undefined
  onSignedIn: () => void
}

export function useSignInForm({ next, onSignedIn }: UseSignInFormInput) {
  const { state } = useAuth()
  const fieldError = useFieldErrorText()
  const form = useForm({ resolver: zodResolver(signInSchema), defaultValues: { email: '', password: '' } })
  const action = useAuthAction(signIn)
  const resendAction = useAuthAction(resendConfirmation)
  const lockout = useLockout()
  const cooldown = useCountdown(RESEND_COOLDOWN_SECONDS)
  const errorText = useAuthErrorText(action.error)
  const resendErrorText = useAuthErrorText(resendAction.error)
  const [showPassword, setShowPassword] = useState(false)
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null)
  const [resent, setResent] = useState(0)

  const submit = form.handleSubmit((values) => {
    if (lockout.locked) return
    lockout.clear()
    resendAction.reset()
    setUnconfirmedEmail(null)
    setResent(0)
    action.run(values, {
      onSuccess: onSignedIn,
      onError: (error) => {
        if (isEmailNotConfirmedError(error)) setUnconfirmedEmail(values.email)
        lockout.start(error)
      },
    })
  })

  const resend = () => {
    if (unconfirmedEmail === null) return
    resendAction.run(
      { email: unconfirmedEmail, next: safeRedirectPath(next) },
      {
        onSuccess: () => {
          setResent((count) => count + 1)
          cooldown.restart()
        },
        onError: (error) => {
          const seconds = retryAfterSeconds(error)
          if (seconds !== null) cooldown.restart(seconds)
        },
      },
    )
  }

  return {
    control: form.control,
    unavailable: state.status === 'unavailable',
    pending: action.pending,
    lockout,
    errorText,
    emailError: fieldError(form.formState.errors.email?.message),
    passwordError: fieldError(form.formState.errors.password?.message),
    showPassword,
    setShowPassword,
    unconfirmedEmail,
    resendPending: resendAction.pending,
    resendErrorText,
    resent,
    resendSecondsLeft: cooldown.left,
    resend,
    submit,
    signUpHref: next === undefined ? '/register' : `/register?next=${encodeURIComponent(next)}`,
  }
}

export type SignInForm = ReturnType<typeof useSignInForm>
