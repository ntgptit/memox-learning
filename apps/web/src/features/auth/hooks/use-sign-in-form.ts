import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import type { AuthService } from '../data/auth-service'
import { signInSchema, type SignInValues } from '../domain/auth-forms'
import { useAuth } from './auth-context'
import { useAuthAction } from './use-auth-action'
import { useAuthErrorText, useFieldErrorText } from './use-auth-error-text'
import { useLockout } from './use-lockout'

const signIn = (service: AuthService, values: SignInValues) => service.signIn(values)

export interface UseSignInFormInput {
  next?: string | undefined
  onSignedIn: () => void
}

export function useSignInForm({ next, onSignedIn }: UseSignInFormInput) {
  const { state } = useAuth()
  const fieldError = useFieldErrorText()
  const form = useForm({ resolver: zodResolver(signInSchema), defaultValues: { email: '', password: '' } })
  const action = useAuthAction(signIn)
  const lockout = useLockout()
  const errorText = useAuthErrorText(action.error)
  const [showPassword, setShowPassword] = useState(false)

  const submit = form.handleSubmit((values) => {
    if (lockout.locked) return
    lockout.clear()
    action.run(values, { onSuccess: onSignedIn, onError: lockout.start })
  })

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
    submit,
    signUpHref: next === undefined ? '/register' : `/register?next=${encodeURIComponent(next)}`,
  }
}

export type SignInForm = ReturnType<typeof useSignInForm>
