import { describe, expect, it } from 'vitest'

import { authError, fakeSession, fakeSupabase, TEST_ORIGIN } from '../../../../tests/auth'

import { CurrentPasswordInvalidError, EmailAlreadyRegisteredError } from './auth-service'

describe('AuthService', () => {
  it('signs up with the confirmation link pointing at /auth/callback with next', async () => {
    const { auth, service } = fakeSupabase()
    await expect(service.signUp({ email: 'a@b.co', password: 'abcdefgh' }, '/decks')).resolves.toEqual({ needsEmailConfirmation: true })
    expect(auth.signUp).toHaveBeenCalledWith({
      email: 'a@b.co',
      password: 'abcdefgh',
      options: { emailRedirectTo: `${TEST_ORIGIN}/auth/callback?next=%2Fdecks` },
    })
  })

  it('reports no confirmation needed when sign-up returns a session', async () => {
    const { auth, service } = fakeSupabase()
    auth.signUp.mockResolvedValue({ data: { session: fakeSession() }, error: null })
    await expect(service.signUp({ email: 'a@b.co', password: 'abcdefgh' }, '/')).resolves.toEqual({ needsEmailConfirmation: false })
  })

  it('rejects an email that already has an account instead of asking to check the inbox', async () => {
    const { auth, service } = fakeSupabase()
    auth.signUp.mockResolvedValue({ data: { user: { id: 'u1', identities: [] }, session: null }, error: null })
    const failure = service.signUp({ email: 'a@b.co', password: 'abcdefgh' }, '/')
    await expect(failure).rejects.toBeInstanceOf(EmailAlreadyRegisteredError)
    await expect(failure).rejects.toMatchObject({ code: 'user_already_exists' })
  })

  it('still asks to check the inbox for a new account', async () => {
    const { auth, service } = fakeSupabase()
    auth.signUp.mockResolvedValue({ data: { user: { id: 'u1', identities: [{ id: 'i1' }] }, session: null }, error: null })
    await expect(service.signUp({ email: 'a@b.co', password: 'abcdefgh' }, '/')).resolves.toEqual({ needsEmailConfirmation: true })
  })

  it('starts Google sign-in with the callback and a same-site next', async () => {
    const { auth, service } = fakeSupabase()
    await service.signInWithGoogle('/decks')
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: `${TEST_ORIGIN}/auth/callback?next=%2Fdecks` } })
    await service.signInWithGoogle('https://evil.example/')
    expect(auth.signInWithOAuth).toHaveBeenLastCalledWith({ provider: 'google', options: { redirectTo: `${TEST_ORIGIN}/auth/callback?next=%2F` } })
    await service.signInWithGoogle(undefined)
    expect(auth.signInWithOAuth).toHaveBeenLastCalledWith({ provider: 'google', options: { redirectTo: `${TEST_ORIGIN}/auth/callback?next=%2F` } })
  })

  it('reports a refused Google sign-in', async () => {
    const { auth, service } = fakeSupabase()
    auth.signInWithOAuth.mockResolvedValue({ data: {}, error: authError('provider is not enabled', 'validation_failed', 400) })
    await expect(service.signInWithGoogle('/')).rejects.toMatchObject({ code: 'validation_failed' })
  })

  it('does not sync for an email-only user', async () => {
    const { rpc, functions, service } = fakeSupabase()
    await service.syncProviderProfile()
    expect(rpc).not.toHaveBeenCalled()
    expect(functions.invoke).not.toHaveBeenCalled()
  })

  it('fills the name and imports the picture for a Google user', async () => {
    const { auth, rpc, functions, service } = fakeSupabase()
    auth.getUser.mockResolvedValue({ data: { user: { id: 'u1', identities: [{ provider: 'email' }, { provider: 'google' }] } }, error: null })
    await service.syncProviderProfile()
    expect(rpc).toHaveBeenCalledWith('fc_accounts_fill_my_profile_from_provider')
    expect(functions.invoke).toHaveBeenCalledWith('media', { body: { action: 'import-provider-avatar' } })
  })

  it('reports a failed sync step', async () => {
    const { auth, rpc, service } = fakeSupabase()
    auth.getUser.mockResolvedValue({ data: { user: { id: 'u1', identities: [{ provider: 'google' }] } }, error: null })
    rpc.mockResolvedValue({ data: null, error: authError('down', 'PGRST000', 503) })
    await expect(service.syncProviderProfile()).rejects.toMatchObject({ message: 'down' })
  })

  it('sends the reset link through the callback to /reset-password', async () => {
    const { auth, service } = fakeSupabase()
    await service.requestPasswordReset('a@b.co')
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('a@b.co', { redirectTo: `${TEST_ORIGIN}/auth/callback?next=%2Freset-password` })
  })

  it('throws the Supabase error as is', async () => {
    const { auth, service } = fakeSupabase()
    const error = authError('Invalid login credentials', 'invalid_credentials', 400)
    auth.signInWithPassword.mockResolvedValue({ data: {}, error })
    await expect(service.signIn({ email: 'a@b.co', password: 'x' })).rejects.toBe(error)
  })

  it('stores the chosen UI locale in user_metadata on sign-up', async () => {
    const { auth, service } = fakeSupabase()
    await service.signUp({ email: 'a@b.co', password: 'abcdefgh' }, '/study', 'ko')
    expect(auth.signUp).toHaveBeenCalledWith({
      email: 'a@b.co',
      password: 'abcdefgh',
      options: { emailRedirectTo: `${TEST_ORIGIN}/auth/callback?next=%2Fstudy`, data: { locale: 'ko' } },
    })
  })

  it('resends the signup confirmation email with the callback URL', async () => {
    const { auth, service } = fakeSupabase()
    await service.resendSignUpConfirmation('a@b.co', '/decks')
    expect(auth.resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'a@b.co',
      options: { emailRedirectTo: `${TEST_ORIGIN}/auth/callback?next=%2Fdecks` },
    })
  })

  it('verifies a 6-digit signup OTP code', async () => {
    const { auth, service } = fakeSupabase()
    await service.verifySignUpCode('a@b.co', '482916')
    expect(auth.verifyOtp).toHaveBeenCalledWith({ email: 'a@b.co', token: '482916', type: 'signup' })
  })

  it('verifies an email token_hash and refuses an invite token_hash while already signed in', async () => {
    const { auth, service } = fakeSupabase()
    await service.verifyEmailTokenHash('hash-1', 'signup')
    expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: 'hash-1', type: 'signup' })

    const signedIn = fakeSupabase(fakeSession())
    await expect(signedIn.service.verifyEmailTokenHash('hash-2', 'invite')).rejects.toThrow(/signed-in/)
    expect(signedIn.auth.verifyOtp).not.toHaveBeenCalled()
  })
})

describe('AuthService.changePassword', () => {
  it('signs in again with the current password, then updates it', async () => {
    const { auth, service } = fakeSupabase()
    await service.changePassword('a@b.co', 'old-secret', 'new-secret')
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'a@b.co', password: 'old-secret' })
    expect(auth.updateUser).toHaveBeenCalledWith({ password: 'new-secret' })
  })

  it('turns a wrong current password into its own error and does not update', async () => {
    const { auth, service } = fakeSupabase()
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: authError('Invalid login credentials', 'invalid_credentials', 400) })
    await expect(service.changePassword('a@b.co', 'x', 'new-secret')).rejects.toBeInstanceOf(CurrentPasswordInvalidError)
    expect(auth.updateUser).not.toHaveBeenCalled()
  })

  it('passes other failures through (rate limit, network)', async () => {
    const { auth, service } = fakeSupabase()
    const limited = authError('Too many requests', 'over_request_rate_limit', 429)
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: limited })
    await expect(service.changePassword('a@b.co', 'x', 'new-secret')).rejects.toBe(limited)
  })
})
