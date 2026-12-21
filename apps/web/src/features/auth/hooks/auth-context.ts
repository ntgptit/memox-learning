import type { Session } from '@supabase/supabase-js'
import { createContext, useContext } from 'react'

import type { AuthService } from '../data/auth-service'

export type AuthState =
  | { status: 'loading' }
  | { status: 'unavailable' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; session: Session }

export interface AuthContextValue {
  state: AuthState
  service: AuthService | null
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (value === undefined) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}
