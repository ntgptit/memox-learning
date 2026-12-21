import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'

import { authErrorMessageId, changePasswordSchema, type ChangePasswordValues } from '@/features/auth'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'

export interface UseChangePasswordFormInput {
  service: { changePassword: (email: string, currentPassword: string, newPassword: string) => Promise<void> } | null
  email: string
  onSaved: () => void
}

const EMPTY: ChangePasswordValues = { currentPassword: '', password: '', confirmPassword: '' }

export function useChangePasswordForm({ service, email, onSaved }: UseChangePasswordFormInput) {
  const t = useT()
  const form = useForm<ChangePasswordValues>({ resolver: zodResolver(changePasswordSchema), defaultValues: EMPTY })
  const [errorId, setErrorId] = useState<string | null>(null)

  const submit = form.handleSubmit(async (values) => {
    setErrorId(null)
    if (service === null) {
      setErrorId('auth.error.unavailable')
      return
    }
    try {
      await service.changePassword(email, values.currentPassword, values.password)
      onSaved()
    } catch (error) {
      setErrorId(authErrorMessageId(error))
    }
  })

  const { errors } = form.formState
  return {
    control: form.control,
    setValue: form.setValue,
    submit,
    pending: form.formState.isSubmitting,
    errorText: errorId === null ? null : t(errorId as MessageId),
    fieldError: (name: keyof ChangePasswordValues): string | undefined => {
      const message = errors[name]?.message
      return message === undefined ? undefined : t(message as MessageId)
    },
  }
}

export type ChangePasswordForm = ReturnType<typeof useChangePasswordForm>
