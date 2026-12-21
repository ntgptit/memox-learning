import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useMemo } from 'react'

import { getUser, type AdminUserDetail } from '../data/user-admin'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'

export type UserDetailState = { status: 'loading' } | { status: 'error' } | { status: 'notFound' } | { status: 'ready'; user: AdminUserDetail }

export function useUserDetail(userId: string): { state: UserDetailState; reload: () => void } {
  const read = useCallback((client: SupabaseClient) => getUser(client, userId), [userId])
  const { state: raw, reload } = useServerRead(read, 'the account')
  const state = useMemo<UserDetailState>(() => (raw.status !== 'ready' ? raw : raw.value === null ? { status: 'notFound' } : { status: 'ready', user: raw.value }), [raw])
  return { state, reload }
}
