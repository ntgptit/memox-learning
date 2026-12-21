import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import { useCountdown } from '@/shared/hooks/use-countdown'

import type { AuthService } from '../data/auth-service'
import { forgotPasswordSchema, RESEND_COOLDOWN_SECONDS, retryAfterSeconds } from '../domain/auth-forms'
import { useAuth } from './auth-context'
import { useAuthAction } from './use-auth-action'
import { useAuthErrorText, useFieldErrorText } from './use-auth-error-text'
import { useLockout } from './use-lockout'

const requestReset = (service: AuthService, email: string) => service.requestPasswordReset(email)

export function useForgotPasswordForm() {
  const { state } = useAuth()
  const fieldError = useFieldErrorText()
  const form = useForm({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: '' } })
  const action = useAuthAction(requestReset)
  const errorText = useAuthErrorText(action.error)
  const lockout = useLockout()
  const cooldown = useCountdown(RESEND_COOLDOWN_SECONDS)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [resent, setResent] = useState(0)

  const submit = form.handleSubmit((values) => {
    if (lockout.locked) return
    lockout.clear()
    action.run(values.email, {
      onSuccess: () => {
        setSentTo(values.email)
        cooldown.restart()
      },
      onError: lockout.start,
    })
  })

  const resend = () => {
    if (sentTo === null) return
    action.run(sentTo, {
      onSuccess: () => {
        setResent((count) => count + 1)
        cooldown.restart()
      },
      onError: (error) => {
        const seconds = retryAfterSeconds(error)
        if (seconds !== null) cooldown.restart(seconds)
      },
    })
  }
  const useDifferentEmail = () => {
    action.reset()
    setResent(0)
    setSentTo(null)
  }

  return {
    control: form.control,
    unavailable: state.status === 'unavailable',
    pending: action.pending,
    lockout,
    errorText,
    emailError: fieldError(form.formState.errors.email?.message),
    sentTo,
    resent,
    secondsLeft: cooldown.left,
    submit,
    resend,
    useDifferentEmail,
  }
}

export type ForgotPasswordForm = ReturnType<typeof useForgotPasswordForm>
