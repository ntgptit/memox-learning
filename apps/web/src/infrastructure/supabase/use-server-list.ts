import { useMemo } from 'react'

import type { SupabaseClient } from '@supabase/supabase-js'

import { useServerRead } from './use-server-read'

export type ServerListState<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; rows: readonly T[] }

export function useServerList<T>(read: (client: SupabaseClient) => Promise<T[]>, enabled = true): { state: ServerListState<T>; reload: () => void } {
  const { state: raw, reload } = useServerRead(read, 'the list', enabled)
  const state = useMemo<ServerListState<T>>(() => (raw.status === 'ready' ? { status: 'ready', rows: raw.value } : raw), [raw])
  return { state, reload }
}
