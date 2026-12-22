import { useEffect, useRef, useState } from 'react'

import type { AuthService } from '../data/auth-service'
import { RESET_PASSWORD_PATH, safeRedirectPath } from '../domain/auth-forms'
import type { InviteTokens } from '../domain/auth-search'
import { useAuth } from './auth-context'

export type AuthCallbackState =
  | { status: 'working' }
  | { status: 'done'; to: string }
  | { status: 'failed' }

interface AuthCallbackInput {
  code: string | undefined
  next: string | undefined
  invite?: InviteTokens | undefined
}

async function openSession(service: AuthService | null, { code, next, invite }: AuthCallbackInput): Promise<AuthCallbackState> {
  if (service === null) return { status: 'failed' }
  try {
    if (code !== undefined) {
      await service.exchangeCode(code)
      return { status: 'done', to: safeRedirectPath(next) }
    }
    if (invite === undefined) return { status: 'failed' }
    await service.acceptInvite(invite)
    return { status: 'done', to: RESET_PASSWORD_PATH }
  } catch {
    return { status: 'failed' }
  }
}

export function useAuthCallback({ code, next, invite }: AuthCallbackInput): AuthCallbackState {
  const { service } = useAuth()
  const [state, setState] = useState<AuthCallbackState>({ status: 'working' })
  const started = useRef<Promise<AuthCallbackState> | null>(null)

  useEffect(() => {
    const unmounted = new AbortController()
    started.current ??= openSession(service, { code, next, invite })
    void started.current.then((result) => {
      if (!unmounted.signal.aborted) setState(result)
    })
    return () => unmounted.abort()
  }, [code, next, invite, service])

  return state
}
