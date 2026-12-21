import { useEffect, useRef, useState } from 'react'

import { safeRedirectPath } from '../domain/auth-forms'
import { useAuth } from './auth-context'

export type AuthCallbackState =
  | { status: 'working' }
  | { status: 'done'; to: string }
  | { status: 'failed' }

export function useAuthCallback({ code, next }: { code: string | undefined; next: string | undefined }): AuthCallbackState {
  const { service } = useAuth()
  const [state, setState] = useState<AuthCallbackState>({ status: 'working' })
  const started = useRef<Promise<AuthCallbackState> | null>(null)

  useEffect(() => {
    const unmounted = new AbortController()
    if (started.current === null) {
      started.current =
        code === undefined || service === null
          ? Promise.resolve({ status: 'failed' })
          : service.exchangeCode(code).then(
              (): AuthCallbackState => ({ status: 'done', to: safeRedirectPath(next) }),
              (): AuthCallbackState => ({ status: 'failed' }),
            )
    }
    void started.current.then((result) => {
      if (!unmounted.signal.aborted) setState(result)
    })
    return () => unmounted.abort()
  }, [code, next, service])

  return state
}
