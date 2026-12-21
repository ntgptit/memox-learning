import { useCallback, useRef, useState } from 'react'

import { useAuth } from './auth-context'
import type { AuthService } from '../data/auth-service'

export class AuthUnavailableError extends Error {
  constructor() {
    super('Supabase is not configured')
    this.name = 'AuthUnavailableError'
  }
}

export interface AuthAction<Input, Output> {
  run: (input: Input, callbacks?: { onSuccess?: (output: Output) => void; onError?: (error: unknown) => void }) => void
  pending: boolean
  error: unknown
  reset: () => void
}

export function useAuthAction<Input, Output>(call: (service: AuthService, input: Input) => Promise<Output>): AuthAction<Input, Output> {
  const { service } = useAuth()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const inFlight = useRef(false)

  const run = useCallback<AuthAction<Input, Output>['run']>(
    (input, callbacks) => {
      if (inFlight.current) return
      if (service === null) {
        const unavailable = new AuthUnavailableError()
        setError(unavailable)
        callbacks?.onError?.(unavailable)
        return
      }
      inFlight.current = true
      setPending(true)
      setError(null)
      call(service, input).then(
        (output) => {
          inFlight.current = false
          setPending(false)
          callbacks?.onSuccess?.(output)
        },
        (failure: unknown) => {
          inFlight.current = false
          setPending(false)
          setError(failure)
          callbacks?.onError?.(failure)
        },
      )
    },
    [call, service],
  )
  const reset = useCallback(() => setError(null), [])

  return { run, pending, error, reset }
}
