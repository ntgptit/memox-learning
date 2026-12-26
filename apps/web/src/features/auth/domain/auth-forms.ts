import { z } from 'zod'

export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_BYTES = 72

const byteLength = (value: string) => new TextEncoder().encode(value).length

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'auth.error.emailInvalid')
  .pipe(z.email('auth.error.emailInvalid'))

const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, 'auth.error.passwordTooShort')
  .refine((value) => byteLength(value) <= PASSWORD_MAX_BYTES, 'auth.error.passwordTooLong')

export const signInSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, 'auth.error.passwordRequired')
    .refine((value) => byteLength(value) <= PASSWORD_MAX_BYTES, 'auth.error.passwordTooLong'),
})

export const signUpSchema = z.object({ email: emailSchema, password: newPasswordSchema })

export const signUpOtpSchema = z.object({
  token: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'auth.error.otpInvalid'),
})

export const forgotPasswordSchema = z.object({ email: emailSchema })

export const resetPasswordSchema = z
  .object({ password: newPasswordSchema, confirmPassword: z.string() })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'auth.error.confirmMismatch',
  })

export const changePasswordSchema = z
  .object({ currentPassword: signInSchema.shape.password, password: newPasswordSchema, confirmPassword: z.string() })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    message: 'auth.error.confirmMismatch',
  })

export type ChangePasswordValues = z.output<typeof changePasswordSchema>
export type SignInValues = z.output<typeof signInSchema>
export type SignUpValues = z.output<typeof signUpSchema>
export type SignUpOtpValues = z.output<typeof signUpOtpSchema>
export type ForgotPasswordValues = z.output<typeof forgotPasswordSchema>
export type ResetPasswordValues = z.output<typeof resetPasswordSchema>

export function safeRedirectPath(value: string | null | undefined, fallback = '/'): string {
  if (typeof value !== 'string' || value === '') return fallback
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback
  try {
    const url = new URL(value, 'https://studybloom.invalid')
    if (url.origin !== 'https://studybloom.invalid') return fallback
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return fallback
  }
}

export function authCallbackUrl(origin: string, next: string): string {
  return `${origin.replace(/\/+$/, '')}/auth/callback?next=${encodeURIComponent(safeRedirectPath(next))}`
}

export const RESET_PASSWORD_PATH = '/reset-password'

export const GUEST_ONLY_PATHS = ['/login', '/register'] as const

const RATE_LIMIT_CODES = new Set(['over_request_rate_limit', 'over_email_send_rate_limit', 'over_sms_send_rate_limit'])

const MESSAGE_BY_CODE: Record<string, string> = {
  invalid_credentials: 'auth.error.invalidCredentials',
  current_password_invalid: 'auth.error.currentPasswordInvalid',
  email_not_confirmed: 'auth.error.emailNotConfirmed',
  user_already_exists: 'auth.error.emailTaken',
  email_exists: 'auth.error.emailTaken',
  weak_password: 'auth.error.weakPassword',
  same_password: 'auth.error.samePassword',
  session_not_found: 'auth.error.sessionExpired',
  otp_expired: 'auth.error.otpExpired',
  over_request_rate_limit: 'auth.error.rateLimited',
  over_email_send_rate_limit: 'auth.error.rateLimited',
  over_sms_send_rate_limit: 'auth.error.rateLimited',
}

function errorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined
  const { code } = error as { code: unknown }
  return typeof code === 'string' ? code : undefined
}

export function isEmailNotConfirmedError(error: unknown): boolean {
  return errorCode(error) === 'email_not_confirmed'
}

function errorStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('status' in error)) return undefined
  const { status } = error as { status: unknown }
  return typeof status === 'number' ? status : undefined
}

function isRateLimited(error: unknown): boolean {
  const code = errorCode(error)
  return (code !== undefined && RATE_LIMIT_CODES.has(code)) || errorStatus(error) === 429
}

export function authErrorMessageId(error: unknown): string {
  const code = errorCode(error)
  if (code !== undefined && code in MESSAGE_BY_CODE) return MESSAGE_BY_CODE[code] as string
  if (isRateLimited(error)) return 'auth.error.rateLimited'
  if (error instanceof TypeError || (error instanceof Error && error.name === 'AuthRetryableFetchError')) return 'auth.error.network'
  return 'auth.error.generic'
}

const MAX_LOCKOUT_SECONDS = 15 * 60

export function retryAfterSeconds(error: unknown): number | null {
  if (!isRateLimited(error) || !(error instanceof Error)) return null
  const match = /(\d+)\s*(?:seconds?|secs?|s)\b/i.exec(error.message)
  if (match === null) return null
  const seconds = Number(match[1])
  return seconds > 0 && seconds <= MAX_LOCKOUT_SECONDS ? seconds : null
}

export const RESEND_COOLDOWN_SECONDS = 60
