import { describe, expect, it } from 'vitest'

import { parseCallbackSearch, parseNextSearch, parseSignInSearch, parseInviteTokens } from './auth-search'

describe('auth search params', () => {
  it('keeps string values and drops the rest', () => {
    expect(parseNextSearch({ next: '/decks' })).toEqual({ next: '/decks' })
    expect(parseNextSearch({ next: 5 })).toEqual({})
    expect(parseNextSearch({ next: '' })).toEqual({})
  })

  it('only knows the "callback" error on sign-in', () => {
    expect(parseSignInSearch({ error: 'callback', next: '/x' })).toEqual({ error: 'callback', next: '/x' })
    expect(parseSignInSearch({ error: 'other' })).toEqual({})
  })

  it('reads the one-time code on the callback', () => {
    expect(parseCallbackSearch({ code: 'abc', next: '/reset-password' })).toEqual({ code: 'abc', next: '/reset-password' })
    expect(parseCallbackSearch({ error: 'access_denied' })).toEqual({})
  })

  it('reads token_hash and email confirmation type only when both are valid', () => {
    expect(parseCallbackSearch({ token_hash: 'h123', type: 'signup', next: '/decks' })).toEqual({ token_hash: 'h123', type: 'signup', next: '/decks' })
    expect(parseCallbackSearch({ token_hash: 'h123', type: 'recovery' })).toEqual({ token_hash: 'h123', type: 'recovery' })
    expect(parseCallbackSearch({ token_hash: 'h123', type: 'unknown' })).toEqual({})
    expect(parseCallbackSearch({ token_hash: 'h123' })).toEqual({})
    expect(parseCallbackSearch({ type: 'signup' })).toEqual({})
  })
})

describe('parseInviteTokens', () => {
  it('reads the session an invitation link carries in the fragment', () => {
    expect(parseInviteTokens('access_token=a.b.c&expires_in=3600&refresh_token=r1&token_type=bearer&type=invite')).toEqual({ accessToken: 'a.b.c', refreshToken: 'r1' })
    expect(parseInviteTokens('#access_token=a&refresh_token=r&type=invite')).toEqual({ accessToken: 'a', refreshToken: 'r' })
  })

  it('refuses every other fragment: another link type, a missing token, an error, nothing', () => {
    for (const hash of ['', 'access_token=a&refresh_token=r', 'access_token=a&refresh_token=r&type=recovery', 'access_token=a&type=invite', 'refresh_token=r&type=invite', 'error=access_denied&error_code=otp_expired'])
      expect(parseInviteTokens(hash)).toBeUndefined()
  })
})
