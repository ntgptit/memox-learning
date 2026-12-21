import { ChevronLeftIcon } from 'lucide-react'
import type { FormEventHandler } from 'react'
import type { Control } from 'react-hook-form'

import { Button } from '@/components/ui/button'
import { useT } from '@/shared/hooks/use-t'

import type { ForgotPasswordValues } from '../domain/auth-forms'
import { AuthHeading } from './auth-frame'
import { AuthTextLink } from './auth-link'
import { AuthNotice, EmailField, LockoutNotice, SubmitButton } from './auth-fields'
import { ActionGroup } from '@/shared/ui'

export interface ForgotPasswordViewProps {
  control: Control<ForgotPasswordValues>
  unavailable: boolean
  pending: boolean
  lockout: { locked: boolean; secondsLeft: number; total: number | null }
  errorText: string | null
  emailError: string | undefined
  sentTo: string | null
  resent: number
  secondsLeft: number
  onSubmit: FormEventHandler<HTMLFormElement>
  onResend: () => void
  onUseDifferentEmail: () => void
}

function BackToSignIn() {
  const t = useT()
  return (
    <AuthTextLink to="/login" data-part="authbox/authr/authf/more" className="gap-1 self-start text-muted-foreground">
      <ChevronLeftIcon aria-hidden="true" className="size-4" />
      {t('auth.forgot.back')}
    </AuthTextLink>
  )
}

export function ForgotPasswordView(props: ForgotPasswordViewProps) {
  const t = useT()
  if (props.sentTo !== null) {
    const { sentTo, resent, secondsLeft, pending, errorText, onResend, onUseDifferentEmail } = props
    return (
      <>
        <BackToSignIn />
        <AuthHeading title={t('auth.forgot.sentTitle')} description={t('auth.forgot.sentBody')} />
        <p className="type-item break-all">{sentTo}</p>
        <p className="text-muted-foreground type-meta">{t('auth.forgot.spamHint')}</p>
        {errorText === null ? null : <AuthNotice>{errorText}</AuthNotice>}
        <p role="status" className="text-success type-meta empty:hidden">
          {resent > 0 ? t('auth.forgot.resent') : ''}
        </p>
        <ActionGroup>
          <Button variant="outline" disabled={secondsLeft > 0 || pending} onClick={onResend}>
            {secondsLeft > 0 ? t('auth.forgot.resendIn', { seconds: secondsLeft }) : t('auth.forgot.resend')}
          </Button>
          <Button variant="ghost" onClick={onUseDifferentEmail}>
            {t('auth.forgot.differentEmail')}
          </Button>
        </ActionGroup>
      </>
    )
  }
  const { control, unavailable, pending, lockout, errorText, emailError, onSubmit } = props
  return (
    <>
      <BackToSignIn />
      <AuthHeading title={t('auth.forgot.title')} description={t('auth.forgot.description')} />
      {unavailable ? <AuthNotice>{t('auth.notice.unavailable')}</AuthNotice> : null}
      {lockout.total !== null ? <LockoutNotice secondsLeft={lockout.secondsLeft} /> : errorText === null ? null : <AuthNotice>{errorText}</AuthNotice>}
      <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4.5">
        <EmailField control={control} name="email" label={t('auth.field.email')} error={emailError} part={'authbox/authr/authf/field'} />
        <SubmitButton label={t('auth.forgot.submit')} busyLabel={t('auth.forgot.submitting')} pending={pending} disabled={lockout.locked} />
      </form>
      <AuthNotice tone="info" part={'authbox/authr/authf/tip'}>{t('auth.forgot.tip')}</AuthNotice>
    </>
  )
}
