import { useEffect, useRef, useState } from 'react'

import type { AuthService } from '../data/auth-service'
import { RESET_PASSWORD_PATH, safeRedirectPath } from '../domain/auth-forms'
import type { EmailConfirmationType, InviteTokens } from '../domain/auth-search'
import { useAuth } from './auth-context'

export type AuthCallbackState =
  | { status: 'working' }
  | { status: 'done'; to: string }
  | { status: 'failed' }

interface AuthCallbackInput {
  code: string | undefined
  next: string | undefined
  tokenHash?: string | undefined
  tokenType?: EmailConfirmationType | undefined
  invite?: InviteTokens | undefined
}

function destinationForTokenType(type: EmailConfirmationType, next: string | undefined): string {
  if (type === 'invite') return RESET_PASSWORD_PATH
  if (type === 'recovery') return safeRedirectPath(next, RESET_PASSWORD_PATH)
  return safeRedirectPath(next)
}

async function openSession(service: AuthService | null, { code, next, tokenHash, tokenType, invite }: AuthCallbackInput): Promise<AuthCallbackState> {
  if (service === null) return { status: 'failed' }
  try {
    if (tokenHash !== undefined && tokenType !== undefined) {
      await service.verifyEmailTokenHash(tokenHash, tokenType)
      return { status: 'done', to: destinationForTokenType(tokenType, next) }
    }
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

export function useAuthCallback({ code, next, tokenHash, tokenType, invite }: AuthCallbackInput): AuthCallbackState {
  const { service } = useAuth()
  const [state, setState] = useState<AuthCallbackState>({ status: 'working' })
  const started = useRef<Promise<AuthCallbackState> | null>(null)

  useEffect(() => {
    const unmounted = new AbortController()
    started.current ??= openSession(service, { code, next, tokenHash, tokenType, invite })
    void started.current.then((result) => {
      if (!unmounted.signal.aborted) setState(result)
    })
    return () => unmounted.abort()
  }, [code, next, tokenHash, tokenType, invite, service])

  return state
}
