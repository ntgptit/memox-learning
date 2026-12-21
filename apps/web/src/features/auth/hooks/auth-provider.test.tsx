import { render, waitFor } from '@testing-library/react'
import type { Session } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

import { fakeSupabase } from '../../../../tests/auth'

import { AuthProvider } from './auth-provider'

function googleSession(): Session {
  return { access_token: 't', refresh_token: 'r', expires_in: 3600, token_type: 'bearer', user: { id: 'u1', email: 'an@example.com', identities: [{ provider: 'email' }, { provider: 'google' }] } } as unknown as Session
}

describe('AuthProvider', () => {
  it('imports the Google picture when the app opens with a stored Google session', async () => {
    const { auth, functions, service } = fakeSupabase(googleSession())
    auth.getUser.mockResolvedValue({ data: { user: googleSession().user }, error: null })
    render(<AuthProvider service={service}>{null}</AuthProvider>)
    await waitFor(() => expect(functions.invoke).toHaveBeenCalledWith('media', { body: { action: 'import-provider-avatar' } }))
  })

  it('makes no profile call for an email-only session', async () => {
    const { auth, functions, service } = fakeSupabase({ ...googleSession(), user: { id: 'u1', email: 'an@example.com', identities: [{ provider: 'email' }] } } as unknown as Session)
    render(<AuthProvider service={service}>{null}</AuthProvider>)
    await waitFor(() => expect(auth.getSession).toHaveBeenCalled())
    await Promise.resolve()
    expect(auth.getUser).not.toHaveBeenCalled()
    expect(functions.invoke).not.toHaveBeenCalled()
  })
})
