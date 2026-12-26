import { renderHook, waitFor } from '@testing-library/react'
import { StrictMode, type ReactNode } from 'react'
import { describe, expect, it } from 'vitest'

import { authError, fakeSession, fakeSupabase } from '../../../../tests/auth'

import type { AuthService } from '../data/auth-service'
import { AuthContext } from './auth-context'
import { useAuthCallback } from './use-auth-callback'

const INVITE = { accessToken: 'a', refreshToken: 'r' }

function wrapperFor(service: AuthService | null) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <StrictMode>
        <AuthContext value={{ state: { status: 'signedOut' }, service }}>{children}</AuthContext>
      </StrictMode>
    )
  }
}

describe('useAuthCallback (SCR-S-AUTH-CALLBACK)', () => {
  it('ST-S-AUTH-CALLBACK-WORKING: works while the code is exchanged, once even when StrictMode runs the effect twice, then goes on to `next`', async () => {
    const { auth, service } = fakeSupabase()
    const { result } = renderHook(() => useAuthCallback({ code: 'c0de', next: '/decks?tab=mine' }), { wrapper: wrapperFor(service) })
    expect(result.current).toEqual({ status: 'working' })
    await waitFor(() => expect(result.current).toEqual({ status: 'done', to: '/decks?tab=mine' }))
    expect(auth.exchangeCodeForSession).toHaveBeenCalledTimes(1)
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('c0de')
  })

  it('leaves the Google profile sync to the app start, so a callback served by an older build cannot skip it', async () => {
    const { auth, rpc, functions, service } = fakeSupabase()
    auth.getUser.mockResolvedValue({ data: { user: { id: 'u1', identities: [{ provider: 'google' }] } }, error: null })
    const { result } = renderHook(() => useAuthCallback({ code: 'c0de', next: '/study' }), { wrapper: wrapperFor(service) })
    await waitFor(() => expect(result.current).toEqual({ status: 'done', to: '/study' }))
    expect(rpc).not.toHaveBeenCalled()
    expect(functions.invoke).not.toHaveBeenCalled()
  })

  it('goes to the app root when `next` is missing or points outside the app', async () => {
    const { service } = fakeSupabase()
    const { result } = renderHook(() => useAuthCallback({ code: 'c0de', next: 'https://evil.example/' }), { wrapper: wrapperFor(service) })
    await waitFor(() => expect(result.current).toEqual({ status: 'done', to: '/' }))
  })

  it('ST-S-AUTH-CALLBACK-FAILED: a code the server refuses fails', async () => {
    const { auth, service } = fakeSupabase()
    auth.exchangeCodeForSession.mockResolvedValue({ data: {}, error: authError('invalid flow state', 'flow_state_not_found', 400) })
    const { result } = renderHook(() => useAuthCallback({ code: 'old', next: '/study' }), { wrapper: wrapperFor(service) })
    await waitFor(() => expect(result.current).toEqual({ status: 'failed' }))
  })

  it('fails at once without a code or without the auth service, and calls nothing', async () => {
    const { auth, service } = fakeSupabase()
    const noCode = renderHook(() => useAuthCallback({ code: undefined, next: '/study' }), { wrapper: wrapperFor(service) })
    await waitFor(() => expect(noCode.result.current).toEqual({ status: 'failed' }))
    const noService = renderHook(() => useAuthCallback({ code: 'c0de', next: '/study' }), { wrapper: wrapperFor(null) })
    await waitFor(() => expect(noService.result.current).toEqual({ status: 'failed' }))
    expect(auth.exchangeCodeForSession).not.toHaveBeenCalled()
  })

  it('opens the session of an invitation once and goes on to set a password, whatever `next` says', async () => {
    const { auth, service } = fakeSupabase()
    const { result } = renderHook(() => useAuthCallback({ code: undefined, next: '/study', invite: INVITE }), { wrapper: wrapperFor(service) })
    await waitFor(() => expect(result.current).toEqual({ status: 'done', to: '/reset-password' }))
    expect(auth.setSession).toHaveBeenCalledTimes(1)
    expect(auth.setSession).toHaveBeenCalledWith({ access_token: 'a', refresh_token: 'r' })
  })

  it('never replaces the account already signed in with the one of an invitation', async () => {
    const { auth, service } = fakeSupabase(fakeSession())
    const { result } = renderHook(() => useAuthCallback({ code: undefined, next: undefined, invite: INVITE }), { wrapper: wrapperFor(service) })
    await waitFor(() => expect(result.current).toEqual({ status: 'failed' }))
    expect(auth.setSession).not.toHaveBeenCalled()
  })

  it('fails when the server refuses the invitation session', async () => {
    const { auth, service } = fakeSupabase()
    auth.setSession.mockResolvedValue({ data: {}, error: authError('invalid token', 'bad_jwt', 403) })
    const { result } = renderHook(() => useAuthCallback({ code: undefined, next: undefined, invite: INVITE }), { wrapper: wrapperFor(service) })
    await waitFor(() => expect(result.current).toEqual({ status: 'failed' }))
  })

  it('verifies a cross-device token_hash for signup and lands on next', async () => {
    const { auth, service } = fakeSupabase()
    const { result } = renderHook(() => useAuthCallback({ code: undefined, next: '/decks', tokenHash: 'h-signup', tokenType: 'signup' }), { wrapper: wrapperFor(service) })
    await waitFor(() => expect(result.current).toEqual({ status: 'done', to: '/decks' }))
    expect(auth.verifyOtp).toHaveBeenCalledTimes(1)
    expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: 'h-signup', type: 'signup' })
  })

  it('routes a recovery or invite token_hash to /reset-password and refuses invite token_hash when signed in', async () => {
    const { auth, service } = fakeSupabase()
    const recovery = renderHook(() => useAuthCallback({ code: undefined, next: undefined, tokenHash: 'h-rec', tokenType: 'recovery' }), { wrapper: wrapperFor(service) })
    await waitFor(() => expect(recovery.result.current).toEqual({ status: 'done', to: '/reset-password' }))
    expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: 'h-rec', type: 'recovery' })

    const signedIn = fakeSupabase(fakeSession())
    const invite = renderHook(() => useAuthCallback({ code: undefined, next: '/study', tokenHash: 'h-inv', tokenType: 'invite' }), { wrapper: wrapperFor(signedIn.service) })
    await waitFor(() => expect(invite.result.current).toEqual({ status: 'failed' }))
    expect(signedIn.auth.verifyOtp).not.toHaveBeenCalled()
  })
})
