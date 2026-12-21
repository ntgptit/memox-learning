import { describe, expect, it } from 'vitest'

import { parseCallbackSearch, parseNextSearch, parseSignInSearch } from './auth-search'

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
})
