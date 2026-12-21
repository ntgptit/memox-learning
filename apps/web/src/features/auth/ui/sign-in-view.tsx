import type { FormEventHandler } from 'react'
import type { Control } from 'react-hook-form'

import { useT } from '@/shared/hooks/use-t'

import type { SignInValues } from '../domain/auth-forms'
import { AuthHeading } from './auth-frame'
import { AuthTextLink } from './auth-link'
import { AuthNotice, EmailField, LockoutNotice, PasswordField, SubmitButton } from './auth-fields'
import { GoogleSignIn, type GoogleSignInProps } from './google-sign-in'

export interface SignInViewProps {
  control: Control<SignInValues>
  next?: string
  callbackFailed?: boolean
  unavailable: boolean
  pending: boolean
  lockout: { locked: boolean; secondsLeft: number; total: number | null }
  errorText: string | null
  emailError: string | undefined
  passwordError: string | undefined
  onSubmit: FormEventHandler<HTMLFormElement>
  google: GoogleSignInProps
}

export function SignInView({ control, next, callbackFailed = false, unavailable, pending, lockout, errorText, emailError, passwordError, onSubmit, google }: SignInViewProps) {
  const t = useT()
  const showLockout = lockout.total !== null
  return (
    <>
      <AuthHeading title={t('auth.signIn.title')} description={t('auth.signIn.description')} />
      {callbackFailed ? <AuthNotice>{t('auth.notice.callbackFailed')}</AuthNotice> : null}
      {unavailable ? <AuthNotice>{t('auth.notice.unavailable')}</AuthNotice> : null}
      {showLockout ? (
        <LockoutNotice secondsLeft={lockout.secondsLeft} action={<AuthTextLink to="/forgot-password">{t('auth.lockout.resetInstead')}</AuthTextLink>} />
      ) : errorText === null ? null : (
        <AuthNotice>{errorText}</AuthNotice>
      )}
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4.5">
        <EmailField control={control} name="email" label={t('auth.field.email')} error={emailError} part={'authbox/authr/authf/field'} />
        <PasswordField control={control} name="password" label={t('auth.field.password')} error={passwordError} autoComplete="current-password" part={'authbox/authr/authf/field-2'} />
        <AuthTextLink to="/forgot-password" data-part="authbox/authr/authf/more" className="self-end">
          {t('auth.signIn.forgot')}
        </AuthTextLink>
        <SubmitButton label={t('auth.signIn.submit')} busyLabel={t('auth.signIn.submitting')} pending={pending} disabled={lockout.locked} />
      </form>
      <GoogleSignIn pending={google.pending} onStart={google.onStart} />
      <p data-part="authbox/authr/authf/meta-2" className="text-center text-muted-foreground type-meta">
        {t('auth.signIn.noAccount')}{' '}
        <AuthTextLink to="/register" next={next} data-part="authbox/authr/authf/meta-2/lk" className="underline">
          {t('auth.signIn.toSignUp')}
        </AuthTextLink>
      </p>
    </>
  )
}
