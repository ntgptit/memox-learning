import { renderHook, waitFor } from '@testing-library/react'
import type { Session } from '@supabase/supabase-js'
import { StrictMode, type ReactNode } from 'react'
import { describe, expect, it } from 'vitest'

import { authError, fakeSupabase } from '../../../../tests/auth'

import type { AuthState } from './auth-context'
import { useProviderProfileSync } from './use-provider-profile-sync'

function strict({ children }: { children: ReactNode }) {
  return <StrictMode>{children}</StrictMode>
}

function signedIn(userId: string, providers: string[]): AuthState {
  const session = { access_token: 't', user: { id: userId, identities: providers.map((provider) => ({ provider })) } } as unknown as Session
  return { status: 'signedIn', session }
}

function googleUser(auth: ReturnType<typeof fakeSupabase>['auth'], userId = 'u1') {
  auth.getUser.mockResolvedValue({ data: { user: { id: userId, identities: [{ provider: 'email' }, { provider: 'google' }] } }, error: null })
}

describe('useProviderProfileSync', () => {
  it('imports the Google name and picture once when the app opens signed in with Google, even when StrictMode runs the effect twice', async () => {
    const { auth, rpc, functions, service } = fakeSupabase()
    googleUser(auth)
    renderHook(() => useProviderProfileSync(signedIn('u1', ['email', 'google']), service), { wrapper: strict })
    await waitFor(() => expect(functions.invoke).toHaveBeenCalledTimes(1))
    expect(functions.invoke).toHaveBeenCalledWith('media', { body: { action: 'import-provider-avatar' } })
    expect(rpc).toHaveBeenCalledWith('fc_accounts_fill_my_profile_from_provider')
  })

  it('tries again on the next app start after a sign-in whose callback ran an older build', async () => {
    const { auth, functions, service } = fakeSupabase()
    googleUser(auth)
    const first = renderHook(() => useProviderProfileSync(signedIn('u1', ['email', 'google']), service))
    await waitFor(() => expect(functions.invoke).toHaveBeenCalledTimes(1))
    first.unmount()
    renderHook(() => useProviderProfileSync(signedIn('u1', ['email', 'google']), service))
    await waitFor(() => expect(functions.invoke).toHaveBeenCalledTimes(2))
  })

  it('leaves an account without a Google identity alone, without a network call', async () => {
    const { auth, rpc, functions, service } = fakeSupabase()
    renderHook(() => useProviderProfileSync(signedIn('u1', ['email']), service))
    await Promise.resolve()
    expect(auth.getUser).not.toHaveBeenCalled()
    expect(rpc).not.toHaveBeenCalled()
    expect(functions.invoke).not.toHaveBeenCalled()
  })

  it('does nothing while signed out or loading', async () => {
    const { auth, service } = fakeSupabase()
    const { rerender } = renderHook(({ state }) => useProviderProfileSync(state, service), { initialProps: { state: { status: 'loading' } as AuthState } })
    rerender({ state: { status: 'signedOut' } })
    await Promise.resolve()
    expect(auth.getUser).not.toHaveBeenCalled()
  })

  it('syncs again for another account signed in on the same page', async () => {
    const { auth, functions, service } = fakeSupabase()
    googleUser(auth)
    const { rerender } = renderHook(({ state }) => useProviderProfileSync(state, service), { initialProps: { state: signedIn('u1', ['google']) } })
    await waitFor(() => expect(functions.invoke).toHaveBeenCalledTimes(1))
    rerender({ state: signedIn('u1', ['google']) })
    googleUser(auth, 'u2')
    rerender({ state: signedIn('u2', ['google']) })
    await waitFor(() => expect(functions.invoke).toHaveBeenCalledTimes(2))
  })

  it('keeps the app running when the sync fails', async () => {
    const { auth, rpc, service } = fakeSupabase()
    googleUser(auth)
    rpc.mockResolvedValue({ data: null, error: authError('down', 'PGRST000', 503) })
    const { result } = renderHook(() => useProviderProfileSync(signedIn('u1', ['google']), service))
    await waitFor(() => expect(rpc).toHaveBeenCalledTimes(1))
    expect(result.current).toBeUndefined()
  })
})
