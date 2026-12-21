import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'

import { getSupabaseClient } from './client'
import { cachedRemoteRead, rememberRemoteRead } from '@/shared/hooks/remote-read-cache'
import { createLogger } from '@/shared/logging/logger'

const log = createLogger('server-read')

export type ServerRead<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: T }

export function useServerRead<T>(read: (client: SupabaseClient) => Promise<T>, what: string, enabled = true): { state: ServerRead<T>; reload: () => void } {
  const client = getSupabaseClient()
  const [state, setState] = useState<ServerRead<T>>(() => (client === null ? { status: 'error' } : (cachedRemoteRead<T>(client, read) ?? { status: 'loading' })))
  const [reloads, setReloads] = useState(0)

  useEffect(() => {
    if (client === null || !enabled) return
    const request = new AbortController()
    read(client).then(
      (value) => {
        if (!request.signal.aborted) setState(rememberRemoteRead(client, read, value))
      },
      (error: unknown) => {
        log.warn(`reading ${what} failed`, error)
        if (!request.signal.aborted) setState({ status: 'error' })
      },
    )
    return () => request.abort()
  }, [client, enabled, read, reloads, what])

  const reload = useCallback(() => setReloads((count) => count + 1), [])
  return { state, reload }
}
