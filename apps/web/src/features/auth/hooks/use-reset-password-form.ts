import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'

import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import type { AuthService } from '../data/auth-service'
import { resetPasswordSchema } from '../domain/auth-forms'
import { useAuth } from './auth-context'
import { useAuthAction } from './use-auth-action'
import { useAuthErrorText, useFieldErrorText } from './use-auth-error-text'

const updatePassword = (service: AuthService, password: string) => service.updatePassword(password)

export function useResetPasswordForm(onDone: () => void) {
  const t = useT()
  const toast = useToast()
  const { state } = useAuth()
  const fieldError = useFieldErrorText()
  const form = useForm({ resolver: zodResolver(resetPasswordSchema), defaultValues: { password: '', confirmPassword: '' } })
  const newPassword = useWatch({ control: form.control, name: 'password' })
  const action = useAuthAction(updatePassword)
  const errorText = useAuthErrorText(action.error)

  const submit = form.handleSubmit((values) =>
    action.run(values.password, {
      onSuccess: () => {
        toast.add({ title: t('auth.reset.success'), type: 'success' })
        onDone()
      },
    }),
  )

  return {
    control: form.control,
    session: state.status === 'loading' ? ('loading' as const) : state.status === 'signedIn' ? ('ready' as const) : ('invalid' as const),
    pending: action.pending,
    errorText,
    newPassword,
    passwordError: fieldError(form.formState.errors.password?.message),
    confirmError: fieldError(form.formState.errors.confirmPassword?.message),
    submit,
  }
}

export type ResetPasswordForm = ReturnType<typeof useResetPasswordForm>
