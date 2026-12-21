import type { FormEventHandler } from 'react'
import type { Control } from 'react-hook-form'

import { Spinner } from '@/components/ui/spinner'
import { useT } from '@/shared/hooks/use-t'
import { buttonVariants } from '@/components/ui/button'
import { AppLink } from '@/shared/ui'

import type { ResetPasswordValues } from '../domain/auth-forms'
import { AuthHeading } from './auth-frame'
import { AuthNotice, PasswordField, SubmitButton } from './auth-fields'

export interface ResetPasswordViewProps {
  control: Control<ResetPasswordValues>
  session: 'loading' | 'ready' | 'invalid'
  pending: boolean
  errorText: string | null
  passwordError: string | undefined
  confirmError: string | undefined
  onSubmit: FormEventHandler<HTMLFormElement>
}

export function ResetPasswordView({ control, session, pending, errorText, passwordError, confirmError, onSubmit }: ResetPasswordViewProps) {
  const t = useT()
  if (session === 'loading') {
    return (
      <p role="status" className="flex items-center gap-2 text-muted-foreground type-body">
        <Spinner />
        {t('common.loading')}
      </p>
    )
  }
  if (session === 'invalid') {
    return (
      <>
        <AuthHeading title={t('auth.reset.invalidLinkTitle')} description={t('auth.reset.invalidLinkBody')} />
        <AppLink to="/forgot-password" className={buttonVariants({ size: 'lg', className: 'w-full' })}>
          {t('auth.reset.requestNew')}
        </AppLink>
      </>
    )
  }
  return (
    <>
      <AuthHeading title={t('auth.reset.title')} description={t('auth.reset.description')} />
      {errorText === null ? null : <AuthNotice>{errorText}</AuthNotice>}
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4.5">
        <PasswordField control={control} name="password" label={t('auth.reset.password')} hint={t('auth.signUp.passwordHint')} error={passwordError} autoComplete="new-password" part={'authbox/authr/authf/field'} />
        <PasswordField control={control} name="confirmPassword" label={t('auth.reset.confirm')} error={confirmError} autoComplete="new-password" part={'authbox/authr/authf/field-2'} />
        <SubmitButton label={t('auth.reset.submit')} busyLabel={t('auth.reset.submitting')} pending={pending} />
      </form>
    </>
  )
}
