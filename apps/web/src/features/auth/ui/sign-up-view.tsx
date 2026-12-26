import type { FormEventHandler } from 'react'
import type { Control } from 'react-hook-form'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'
import { ActionGroup } from '@/shared/ui'

import type { SignUpOtpValues, SignUpValues } from '../domain/auth-forms'
import { AuthHeading } from './auth-frame'
import { AuthTextLink } from './auth-link'
import { AuthNotice, EmailField, LockoutNotice, OtpCodeField, PasswordField, SubmitButton } from './auth-fields'
import { GoogleSignIn, type GoogleSignInProps } from './google-sign-in'

export interface SignUpViewProps {
  control: Control<SignUpValues>
  otpControl?: Control<SignUpOtpValues>
  next: string
  unavailable: boolean
  pending: boolean
  resendPending?: boolean
  otpPending?: boolean
  lockout: { locked: boolean; secondsLeft: number; total: number | null }
  errorText: string | null
  confirmationErrorText?: string | null
  emailError: string | undefined
  passwordError: string | undefined
  otpError?: string | undefined
  confirmationSentTo: string | null
  resent?: number
  resendSecondsLeft?: number
  onResend?: () => void
  onSubmitOtp?: FormEventHandler<HTMLFormElement>
  onUseDifferentEmail: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
  google: GoogleSignInProps
}

export function SignUpView(props: SignUpViewProps) {
  const t = useT()
  if (props.confirmationSentTo !== null) {
    const {
      confirmationSentTo,
      otpControl,
      otpError,
      otpPending = false,
      confirmationErrorText = null,
      resent = 0,
      resendSecondsLeft = 0,
      resendPending = false,
      onResend,
      onSubmitOtp,
      onUseDifferentEmail,
    } = props
    return (
      <>
        <AuthHeading title={t('auth.signUp.checkEmailTitle')} description={t('auth.signUp.checkEmailBody')} />
        <p className="type-item break-all">{confirmationSentTo}</p>
        {confirmationErrorText === null ? null : <AuthNotice>{confirmationErrorText}</AuthNotice>}
        {otpControl !== undefined && onSubmitOtp !== undefined ? (
          <form noValidate onSubmit={onSubmitOtp} className="flex flex-col gap-4">
            <OtpCodeField control={otpControl} name="token" label={t('auth.signUp.otpLabel')} hint={t('auth.signUp.otpHint')} error={otpError} disabled={otpPending} />
            <SubmitButton label={t('auth.signUp.verifyOtp')} busyLabel={t('auth.signUp.verifyingOtp')} pending={otpPending} />
          </form>
        ) : null}
        <p role="status" className="text-success type-meta empty:hidden">
          {resent > 0 ? t('auth.signUp.resent') : ''}
        </p>
        <p className="text-muted-foreground type-meta">{t('auth.signUp.checkEmailHint')}</p>
        <ActionGroup>
          {onResend !== undefined ? (
            <Button type="button" variant="outline" disabled={resendSecondsLeft > 0 || resendPending} onClick={onResend}>
              {resendSecondsLeft > 0 ? t('auth.signUp.resendIn', { seconds: resendSecondsLeft }) : t('auth.signUp.resend')}
            </Button>
          ) : null}
          <Button type="button" variant={onResend === undefined ? 'outline' : 'ghost'} onClick={onUseDifferentEmail}>
            {t('auth.signUp.differentEmail')}
          </Button>
        </ActionGroup>
      </>
    )
  }
  const { control, next, unavailable, pending, lockout, errorText, emailError, passwordError, onSubmit, google } = props
  return (
    <>
      <AuthHeading title={t('auth.signUp.title')} description={t('auth.signUp.description')} />
      {unavailable ? <AuthNotice>{t('auth.notice.unavailable')}</AuthNotice> : null}
      {lockout.total !== null ? <LockoutNotice secondsLeft={lockout.secondsLeft} /> : errorText === null ? null : <AuthNotice>{errorText}</AuthNotice>}
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
        <EmailField control={control} name="email" label={t('auth.field.email')} error={emailError} part={'authbox/authr/authf/field'} />
        <PasswordField control={control} name="password" label={t('auth.field.password')} hint={t('auth.signUp.passwordHint')} error={passwordError} autoComplete="new-password" part={'authbox/authr/authf/field-2'} />
        <SubmitButton label={t('auth.signUp.submit')} busyLabel={t('auth.signUp.submitting')} pending={pending} disabled={lockout.locked} />
      </form>
      <GoogleSignIn pending={google.pending} onStart={google.onStart} />
      <p data-part="authbox/authr/authf/meta-2" className="text-center text-muted-foreground type-meta">
        {t('auth.signUp.haveAccount')}{' '}
        <AuthTextLink to="/login" next={next} data-part="authbox/authr/authf/meta-2/lk" className="underline">
          {t('auth.signUp.toSignIn')}
        </AuthTextLink>
      </p>
    </>
  )
}
