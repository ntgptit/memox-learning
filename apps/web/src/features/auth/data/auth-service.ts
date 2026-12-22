import type { Session, SupabaseClient } from '@supabase/supabase-js'

import { authCallbackUrl, RESET_PASSWORD_PATH, safeRedirectPath, type SignInValues, type SignUpValues } from '../domain/auth-forms'
import type { InviteTokens } from '../domain/auth-search'

export class CurrentPasswordInvalidError extends Error {
  readonly code = 'current_password_invalid'

  constructor() {
    super('The current password is wrong')
    this.name = 'CurrentPasswordInvalidError'
  }
}

export class EmailAlreadyRegisteredError extends Error {
  readonly code = 'user_already_exists'

  constructor() {
    super('An account with this email already exists')
    this.name = 'EmailAlreadyRegisteredError'
  }
}

const GOOGLE_PROVIDER = 'google'

export function hasGoogleIdentity(user: { identities?: { provider?: unknown }[] } | null | undefined): boolean {
  return user?.identities?.some((identity) => identity.provider === GOOGLE_PROVIDER) ?? false
}

function isExistingAccount(user: { identities?: unknown[] } | null | undefined): boolean {
  return Array.isArray(user?.identities) && user.identities.length === 0
}

export class AuthService {
  private readonly client: SupabaseClient
  private readonly origin: string

  constructor(client: SupabaseClient, origin: string) {
    this.client = client
    this.origin = origin
  }

  async signIn(values: SignInValues): Promise<void> {
    const { error } = await this.client.auth.signInWithPassword({ email: values.email, password: values.password })
    if (error) throw error
  }

  async signUp(values: SignUpValues, next: string): Promise<{ needsEmailConfirmation: boolean }> {
    const { data, error } = await this.client.auth.signUp({
      email: values.email,
      password: values.password,
      options: { emailRedirectTo: authCallbackUrl(this.origin, next) },
    })
    if (error) throw error
    if (isExistingAccount(data.user)) throw new EmailAlreadyRegisteredError()
    return { needsEmailConfirmation: data.session === null }
  }

  async signInWithGoogle(next: string | undefined): Promise<void> {
    const { error } = await this.client.auth.signInWithOAuth({
      provider: GOOGLE_PROVIDER,
      options: { redirectTo: authCallbackUrl(this.origin, safeRedirectPath(next)) },
    })
    if (error) throw error
  }

  async syncProviderProfile(): Promise<void> {
    const { data, error } = await this.client.auth.getUser()
    if (error) throw error
    if (!hasGoogleIdentity(data.user)) return
    const [profile, avatar] = await Promise.all([
      this.client.rpc('fc_accounts_fill_my_profile_from_provider'),
      this.client.functions.invoke('media', { body: { action: 'import-provider-avatar' } }),
    ])
    if (profile.error) throw profile.error
    if (avatar.error) throw avatar.error
  }

  async requestPasswordReset(email: string): Promise<void> {
    const { error } = await this.client.auth.resetPasswordForEmail(email, {
      redirectTo: authCallbackUrl(this.origin, RESET_PASSWORD_PATH),
    })
    if (error) throw error
  }

  async updatePassword(password: string): Promise<void> {
    const { error } = await this.client.auth.updateUser({ password })
    if (error) throw error
  }

  async changePassword(email: string, currentPassword: string, newPassword: string): Promise<void> {
    const { error: checkError } = await this.client.auth.signInWithPassword({ email, password: currentPassword })
    if (checkError) {
      if ((checkError as { code?: unknown }).code === 'invalid_credentials') throw new CurrentPasswordInvalidError()
      throw checkError
    }
    await this.updatePassword(newPassword)
  }

  async setUserData(data: Record<string, unknown>): Promise<void> {
    const { error } = await this.client.auth.updateUser({ data })
    if (error) throw error
  }

  async exchangeCode(code: string): Promise<void> {
    const { error } = await this.client.auth.exchangeCodeForSession(code)
    if (error) throw error
  }

  async acceptInvite(tokens: InviteTokens): Promise<void> {
    if ((await this.currentSession()) !== null) throw new Error('An invitation cannot replace the signed-in account')
    const { error } = await this.client.auth.setSession({ access_token: tokens.accessToken, refresh_token: tokens.refreshToken })
    if (error) throw error
  }

  async signOut(): Promise<void> {
    const { error } = await this.client.auth.signOut()
    if (error) throw error
  }

  async currentSession(): Promise<Session | null> {
    const { data } = await this.client.auth.getSession()
    return data.session
  }

  onSessionChange(listener: (session: Session | null) => void): () => void {
    const { data } = this.client.auth.onAuthStateChange((_event, session) => listener(session))
    return () => data.subscription.unsubscribe()
  }
}

