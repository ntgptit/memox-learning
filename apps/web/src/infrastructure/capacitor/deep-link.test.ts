import { describe, expect, it } from 'vitest'

import { APP_LINK_ORIGIN, authRedirectOrigin, deepLinkPath } from './deep-link'

const ALLOWED = ['/auth/callback']

describe('deepLinkPath', () => {
  it('follows an allowed path with its query, as on the web', () => {
    expect(deepLinkPath('com.memox.learning://app/auth/callback?code=abc&next=%2Freset-password', ALLOWED)).toBe(
      '/auth/callback?code=abc&next=%2Freset-password',
    )
    expect(deepLinkPath('com.memox.learning://app/auth/callback/', ALLOWED)).toBe('/auth/callback')
  })

  it('opens the start screen for an unknown path', () => {
    expect(deepLinkPath('com.memox.learning://app/admin/users', ALLOWED)).toBe('/')
    expect(deepLinkPath('com.memox.learning://app/', ALLOWED)).toBe('/')
  })

  it('opens the start screen for another scheme or host, or a malformed link', () => {
    expect(deepLinkPath('https://app/auth/callback?code=abc', ALLOWED)).toBe('/')
    expect(deepLinkPath('com.memox.learning://evil/auth/callback?code=abc', ALLOWED)).toBe('/')
    expect(deepLinkPath('not a url', ALLOWED)).toBe('/')
  })
})

describe('authRedirectOrigin', () => {
  it('keeps the page origin on the web and uses the app scheme in the native app', () => {
    expect(authRedirectOrigin('https://studybloom.app', false)).toBe('https://studybloom.app')
    expect(authRedirectOrigin('https://localhost', true)).toBe(APP_LINK_ORIGIN)
    expect(APP_LINK_ORIGIN).toBe('com.memox.learning://app')
  })
})
