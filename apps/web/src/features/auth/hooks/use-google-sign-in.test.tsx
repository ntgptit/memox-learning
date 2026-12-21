import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'

import { authError, fakeSupabase } from '../../../../tests/auth'

import type { AuthService } from '../data/auth-service'
import { AuthContext } from './auth-context'
import { useGoogleSignIn } from './use-google-sign-in'

function wrapperFor(service: AuthService | null) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return <AuthContext value={{ state: { status: 'signedOut' }, service }}>{children}</AuthContext>
  }
}

describe('useGoogleSignIn', () => {
  it('starts Google sign-in with next and stays busy while the browser leaves', async () => {
    const { auth, service } = fakeSupabase()
    const { result } = renderHook(() => useGoogleSignIn('/decks'), { wrapper: wrapperFor(service) })
    act(() => result.current.start())
    expect(result.current.pending).toBe(true)
    await waitFor(() => expect(auth.signInWithOAuth).toHaveBeenCalledOnce())
    expect(auth.signInWithOAuth.mock.calls[0]?.[0]).toMatchObject({ provider: 'google' })
    expect(result.current.failed).toBe(false)
  })

  it('says it failed when Google sign-in cannot start', async () => {
    const { auth, service } = fakeSupabase()
    auth.signInWithOAuth.mockResolvedValue({ data: {}, error: authError('provider is not enabled', 'validation_failed', 400) })
    const { result } = renderHook(() => useGoogleSignIn(undefined), { wrapper: wrapperFor(service) })
    act(() => result.current.start())
    await waitFor(() => expect(result.current.failed).toBe(true))
    expect(result.current.pending).toBe(false)
  })

  it('says it failed without an auth service', async () => {
    const { result } = renderHook(() => useGoogleSignIn('/'), { wrapper: wrapperFor(null) })
    act(() => result.current.start())
    await waitFor(() => expect(result.current.failed).toBe(true))
  })
})
