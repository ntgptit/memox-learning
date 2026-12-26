import { describe, expect, it } from 'vitest'

import {
  authCallbackUrl,
  authErrorMessageId,
  forgotPasswordSchema,
  isEmailNotConfirmedError,
  resetPasswordSchema,
  retryAfterSeconds,
  safeRedirectPath,
  signInSchema,
  signUpOtpSchema,
  signUpSchema,
} from './auth-forms'

const messages = (result: { error?: { issues: { message: string }[] } }) => result.error?.issues.map((issue) => issue.message) ?? []

class FakeAuthError extends Error {
  readonly code: string | undefined
  readonly status: number | undefined

  constructor(message: string, code?: string, status?: number) {
    super(message)
    this.code = code
    this.status = status
  }
}

describe('signUpSchema', () => {
  it('trims and lowercases the email and accepts 8..72-byte passwords', () => {
    expect(signUpSchema.safeParse({ email: ' An@Example.com ', password: 'abcdefgh' })).toMatchObject({
      success: true,
      data: { email: 'an@example.com' },
    })
  })

  it('reports each problem as a message id', () => {
    expect(messages(signUpSchema.safeParse({ email: 'nope', password: 'abcdefgh' }))).toEqual(['auth.error.emailInvalid'])
    expect(messages(signUpSchema.safeParse({ email: 'a@b.co', password: 'short' }))).toEqual(['auth.error.passwordTooShort'])
    expect(messages(signUpSchema.safeParse({ email: 'a@b.co', password: 'x'.repeat(73) }))).toEqual(['auth.error.passwordTooLong'])
  })

  it('counts the limit in bytes, not characters', () => {
    expect(messages(signUpSchema.safeParse({ email: 'a@b.co', password: 'ế'.repeat(25) }))).toEqual(['auth.error.passwordTooLong'])
  })
})

describe('signUpOtpSchema', () => {
  it('accepts a 6-digit numeric code and rejects anything else', () => {
    expect(signUpOtpSchema.safeParse({ token: ' 482916 ' })).toMatchObject({ success: true, data: { token: '482916' } })
    expect(messages(signUpOtpSchema.safeParse({ token: '12345' }))).toEqual(['auth.error.otpInvalid'])
    expect(messages(signUpOtpSchema.safeParse({ token: '12ab56' }))).toEqual(['auth.error.otpInvalid'])
  })
})

describe('signInSchema', () => {
  it('needs an email and any non-empty password (no minimum: old passwords still work)', () => {
    expect(signInSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true)
    expect(messages(signInSchema.safeParse({ email: 'a@b.co', password: '' }))).toEqual(['auth.error.passwordRequired'])
  })
})

describe('forgotPasswordSchema / resetPasswordSchema', () => {
  it('forgot needs a valid email', () => {
    expect(messages(forgotPasswordSchema.safeParse({ email: 'x' }))).toEqual(['auth.error.emailInvalid'])
  })

  it('reset needs a new password and the same text again', () => {
    expect(resetPasswordSchema.safeParse({ password: 'abcdefgh', confirmPassword: 'abcdefgh' }).success).toBe(true)
    expect(resetPasswordSchema.safeParse({ password: 'abcdefgh', confirmPassword: 'abcdefgX' }).error?.issues[0]).toMatchObject({
      path: ['confirmPassword'],
      message: 'auth.error.confirmMismatch',
    })
  })
})

describe('safeRedirectPath', () => {
  it('keeps same-site paths with query and hash', () => {
    expect(safeRedirectPath('/decks?tab=1#x')).toBe('/decks?tab=1#x')
  })

  it.each([null, undefined, '', 'decks', '//evil.com', '/\\evil.com', 'https://evil.com/x', 'javascript:alert(1)'])('rejects %j', (value) => {
    expect(safeRedirectPath(value)).toBe('/')
  })
})

describe('authCallbackUrl', () => {
  it('points at /auth/callback with the safe next path', () => {
    expect(authCallbackUrl('https://app.example/', '/decks')).toBe('https://app.example/auth/callback?next=%2Fdecks')
    expect(authCallbackUrl('https://app.example', '//evil')).toBe('https://app.example/auth/callback?next=%2F')
  })
})

describe('authErrorMessageId', () => {
  it('maps known Supabase codes, then the kind of failure', () => {
    expect(authErrorMessageId({ code: 'invalid_credentials' })).toBe('auth.error.invalidCredentials')
    expect(authErrorMessageId({ code: 'email_not_confirmed' })).toBe('auth.error.emailNotConfirmed')
    expect(authErrorMessageId({ code: 'email_exists' })).toBe('auth.error.emailTaken')
    expect(authErrorMessageId({ code: 'same_password' })).toBe('auth.error.samePassword')
    expect(authErrorMessageId({ code: 'otp_expired' })).toBe('auth.error.otpExpired')
    expect(authErrorMessageId({ code: 'over_email_send_rate_limit' })).toBe('auth.error.rateLimited')
    expect(authErrorMessageId(new FakeAuthError('Too many', undefined, 429))).toBe('auth.error.rateLimited')
    expect(authErrorMessageId(new TypeError('Failed to fetch'))).toBe('auth.error.network')
    expect(authErrorMessageId(new Error('boom'))).toBe('auth.error.generic')
    expect(isEmailNotConfirmedError({ code: 'email_not_confirmed' })).toBe(true)
    expect(isEmailNotConfirmedError({ code: 'invalid_credentials' })).toBe(false)
  })
})

describe('retryAfterSeconds', () => {
  it('reads the wait from a rate-limit message', () => {
    const error = new FakeAuthError('For security purposes, you can only request this after 37 seconds.', 'over_email_send_rate_limit', 429)
    expect(retryAfterSeconds(error)).toBe(37)
  })

  it('is null when no wait is named, the wait is absurd, or the error is not a rate limit', () => {
    expect(retryAfterSeconds(new FakeAuthError('Too many requests', 'over_request_rate_limit', 429))).toBeNull()
    expect(retryAfterSeconds(new FakeAuthError('after 99999 seconds', 'over_request_rate_limit'))).toBeNull()
    expect(retryAfterSeconds(new FakeAuthError('after 30 seconds', 'invalid_credentials', 400))).toBeNull()
    expect(retryAfterSeconds(null)).toBeNull()
  })
})
