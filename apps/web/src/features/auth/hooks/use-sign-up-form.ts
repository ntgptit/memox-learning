import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useIntl } from 'react-intl'

import { DEFAULT_LOCALE, isAppLocale, type AppLocale } from '@/l10n/locales'
import { useCountdown } from '@/shared/hooks/use-countdown'

import type { AuthService } from '../data/auth-service'
import { RESEND_COOLDOWN_SECONDS, retryAfterSeconds, signUpOtpSchema, signUpSchema, type SignUpValues } from '../domain/auth-forms'
import { useAuth } from './auth-context'
import { useAuthAction } from './use-auth-action'
import { useAuthErrorText, useFieldErrorText } from './use-auth-error-text'
import { useLockout } from './use-lockout'

interface SignUpInput {
  values: SignUpValues
  next: string
  locale: AppLocale
}
interface ResendInput {
  email: string
  next: string
}
interface VerifyOtpInput {
  email: string
  token: string
}

const signUp = (service: AuthService, input: SignUpInput) => service.signUp(input.values, input.next, input.locale)
const resendConfirmation = (service: AuthService, input: ResendInput) => service.resendSignUpConfirmation(input.email, input.next)
const verifyCode = (service: AuthService, input: VerifyOtpInput) => service.verifySignUpCode(input.email, input.token)

export interface UseSignUpFormInput {
  next: string
  onSignedUp: () => void
}

export function useSignUpForm({ next, onSignedUp }: UseSignUpFormInput) {
  const { state } = useAuth()
  const { locale: intlLocale } = useIntl()
  const locale: AppLocale = isAppLocale(intlLocale) ? intlLocale : DEFAULT_LOCALE
  const fieldError = useFieldErrorText()
  const form = useForm({ resolver: zodResolver(signUpSchema), defaultValues: { email: '', password: '' } })
  const otpForm = useForm({ resolver: zodResolver(signUpOtpSchema), defaultValues: { token: '' } })
  const newPassword = useWatch({ control: form.control, name: 'password' })
  const action = useAuthAction(signUp)
  const resendAction = useAuthAction(resendConfirmation)
  const otpAction = useAuthAction(verifyCode)
  const lockout = useLockout()
  const cooldown = useCountdown(RESEND_COOLDOWN_SECONDS)
  const errorText = useAuthErrorText(action.error)
  const confirmationErrorText = useAuthErrorText(otpAction.error ?? resendAction.error)
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(null)
  const [resent, setResent] = useState(0)

  const submit = form.handleSubmit((values) => {
    if (lockout.locked) return
    lockout.clear()
    action.run(
      { values, next, locale },
      {
        onSuccess: (result) => {
          if (result.needsEmailConfirmation) {
            setConfirmationSentTo(values.email)
            setResent(0)
            otpForm.reset()
            otpAction.reset()
            resendAction.reset()
            cooldown.restart()
          } else {
            onSignedUp()
          }
        },
        onError: lockout.start,
      },
    )
  })

  const resend = () => {
    if (confirmationSentTo === null) return
    otpAction.reset()
    resendAction.run(
      { email: confirmationSentTo, next },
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

  const submitOtp = otpForm.handleSubmit(({ token }) => {
    if (confirmationSentTo === null) return
    resendAction.reset()
    otpAction.run(
      { email: confirmationSentTo, token },
      {
        onSuccess: () => {
          setConfirmationSentTo(null)
          onSignedUp()
        },
      },
    )
  })

  const forgetConfirmation = () => {
    action.reset()
    resendAction.reset()
    otpAction.reset()
    otpForm.reset()
    setResent(0)
    setConfirmationSentTo(null)
  }

  return {
    control: form.control,
    otpControl: otpForm.control,
    unavailable: state.status === 'unavailable',
    pending: action.pending,
    resendPending: resendAction.pending,
    otpPending: otpAction.pending,
    lockout,
    errorText,
    confirmationErrorText,
    emailError: fieldError(form.formState.errors.email?.message),
    passwordError: fieldError(form.formState.errors.password?.message),
    otpError: fieldError(otpForm.formState.errors.token?.message),
    newPassword,
    confirmationSentTo,
    resent,
    resendSecondsLeft: cooldown.left,
    forgetConfirmation,
    submit,
    submitOtp,
    resend,
    signInHref: `/login?next=${encodeURIComponent(next)}`,
  }
}

export type SignUpForm = ReturnType<typeof useSignUpForm>
