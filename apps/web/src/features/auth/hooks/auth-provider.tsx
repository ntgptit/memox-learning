import type { Session } from '@supabase/supabase-js'
import { useEffect, useMemo, useState, type ReactNode } from 'react'

import { authRedirectOrigin } from '@/infrastructure/capacitor/deep-link'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { markStartup } from '@/shared/logging/startup-marks'

import { AuthService } from '../data/auth-service'
import { AuthContext, type AuthContextValue, type AuthState } from './auth-context'
import { useProviderProfileSync } from './use-provider-profile-sync'

function defaultService(): AuthService | null {
  const client = getSupabaseClient()
  return client === null ? null : new AuthService(client, authRedirectOrigin(window.location.origin))
}

function toState(session: Session | null): AuthState {
  return session === null ? { status: 'signedOut' } : { status: 'signedIn', session }
}

interface AuthProviderProps {
  children: ReactNode
  service?: AuthService | null
}

export function AuthProvider({ children, service: serviceProp }: AuthProviderProps) {
  const [service] = useState<AuthService | null>(() => (serviceProp === undefined ? defaultService() : serviceProp))
  const [state, setState] = useState<AuthState>(() => (service === null ? { status: 'unavailable' } : { status: 'loading' }))

  useEffect(() => {
    if (service === null) return
    let active = true
    const unsubscribe = service.onSessionChange((session) => {
      if (active) setState(toState(session))
    })
    const settle = (session: Session | null) => {
      if (active) setState((current) => (current.status === 'loading' ? toState(session) : current))
    }
    service.currentSession().then(settle, () => settle(null))
    return () => {
      active = false
      unsubscribe()
    }
  }, [service])

  useEffect(() => {
    if (state.status !== 'loading') markStartup('auth-ready')
  }, [state.status])

  useProviderProfileSync(state, service)

  const value = useMemo<AuthContextValue>(() => ({ state, service }), [state, service])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
