import { useCallback } from 'react'

import type { AuthService } from '../data/auth-service'
import { useAuthAction } from './use-auth-action'

const startGoogle = (service: AuthService, next: string | undefined) => service.signInWithGoogle(next)

export interface GoogleSignIn {
  start: () => void
  pending: boolean
  failed: boolean
}

export function useGoogleSignIn(next: string | undefined): GoogleSignIn {
  const action = useAuthAction(startGoogle)
  const { run } = action
  const start = useCallback(() => run(next), [run, next])
  return { start, pending: action.pending, failed: action.error !== null }
}
