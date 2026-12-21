import { useEffect, useRef } from 'react'

import { createLogger } from '@/shared/logging/logger'

import { hasGoogleIdentity, type AuthService } from '../data/auth-service'
import type { AuthState } from './auth-context'

const log = createLogger('provider-profile')

export function useProviderProfileSync(state: AuthState, service: AuthService | null): void {
  const syncedUser = useRef<string | null>(null)
  const user = state.status === 'signedIn' ? state.session.user : null
  const userId = user !== null && hasGoogleIdentity(user) ? user.id : null

  useEffect(() => {
    if (userId === null || service === null || syncedUser.current === userId) return
    syncedUser.current = userId
    service.syncProviderProfile().catch((error: unknown) => log.warn('provider profile sync failed', error))
  }, [userId, service])
}
