import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'

import type { AuthService } from '../data/auth-service'
import { signUpSchema, type SignUpValues } from '../domain/auth-forms'
import { useAuth } from './auth-context'
import { useAuthAction } from './use-auth-action'
import { useAuthErrorText, useFieldErrorText } from './use-auth-error-text'
import { useLockout } from './use-lockout'

interface SignUpInput {
  values: SignUpValues
  next: string
}
const signUp = (service: AuthService, input: SignUpInput) => service.signUp(input.values, input.next)

export interface UseSignUpFormInput {
  next: string
  onSignedUp: () => void
}

export function useSignUpForm({ next, onSignedUp }: UseSignUpFormInput) {
  const { state } = useAuth()
  const fieldError = useFieldErrorText()
  const form = useForm({ resolver: zodResolver(signUpSchema), defaultValues: { email: '', password: '' } })
  const newPassword = useWatch({ control: form.control, name: 'password' })
  const action = useAuthAction(signUp)
  const lockout = useLockout()
  const errorText = useAuthErrorText(action.error)
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(null)

  const submit = form.handleSubmit((values) => {
    if (lockout.locked) return
    lockout.clear()
    action.run(
      { values, next },
      {
        onSuccess: (result) => {
          if (result.needsEmailConfirmation) setConfirmationSentTo(values.email)
          else onSignedUp()
        },
        onError: lockout.start,
      },
    )
  })

  return {
    control: form.control,
    unavailable: state.status === 'unavailable',
    pending: action.pending,
    lockout,
    errorText,
    emailError: fieldError(form.formState.errors.email?.message),
    passwordError: fieldError(form.formState.errors.password?.message),
    newPassword,
    confirmationSentTo,
    forgetConfirmation: () => setConfirmationSentTo(null),
    submit,
    signInHref: `/login?next=${encodeURIComponent(next)}`,
  }
}

export type SignUpForm = ReturnType<typeof useSignUpForm>
