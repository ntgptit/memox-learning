import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { vi } from 'vitest'

import { AuthService } from '@/features/auth/data/auth-service'

export const TEST_ORIGIN = 'https://app.test'

export function fakeSession(email = 'an@example.com'): Session {
  return { access_token: 't', refresh_token: 'r', expires_in: 3600, token_type: 'bearer', user: { id: 'u1', email } } as unknown as Session
}

/** A Supabase client whose auth calls are mocks; each resolves with no error by default. */
export function fakeSupabase(session: Session | null = null) {
  const auth = {
    signInWithPassword: vi.fn().mockResolvedValue({ data: {}, error: null }),
    signUp: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    resetPasswordForEmail: vi.fn().mockResolvedValue({ data: {}, error: null }),
    updateUser: vi.fn().mockResolvedValue({ data: {}, error: null }),
    exchangeCodeForSession: vi.fn().mockResolvedValue({ data: {}, error: null }),
    verifyOtp: vi.fn().mockResolvedValue({ data: {}, error: null }),
    resend: vi.fn().mockResolvedValue({ data: {}, error: null }),
    setSession: vi.fn().mockResolvedValue({ data: {}, error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    getSession: vi.fn().mockResolvedValue({ data: { session } }),
    onAuthStateChange: vi.fn().mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } }),
    signInWithOAuth: vi.fn().mockResolvedValue({ data: {}, error: null }),
    getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'u1', identities: [{ provider: 'email' }] } }, error: null }),
  }
  const rpc = vi.fn().mockResolvedValue({ data: { display_name: null, filled: false }, error: null })
  const functions = { invoke: vi.fn().mockResolvedValue({ data: { status: 'none' }, error: null }) }
  const client = { auth, rpc, functions } as unknown as SupabaseClient
  return { auth, rpc, functions, service: new AuthService(client, TEST_ORIGIN) }
}

/** Supabase-like error: an Error with the auth `code` and HTTP `status`. */
export function authError(message: string, code?: string, status?: number): Error {
  return Object.assign(new Error(message), { code, status })
}
