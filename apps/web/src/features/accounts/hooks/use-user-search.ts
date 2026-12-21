import { useEffect, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'

import { searchUsers, type AdminUserRow } from '../data/user-admin'

export const USER_SEARCH_DELAY_MS = 250
export const USER_SEARCH_LIMIT = 8

export interface UserSearchState {
  status: 'idle' | 'searching' | 'ready' | 'error'
  users: readonly AdminUserRow[]
}

interface SearchAnswer {
  query: string
  status: 'ready' | 'error'
  users: readonly AdminUserRow[]
}

const NO_USERS: readonly AdminUserRow[] = []
const IDLE: UserSearchState = { status: 'idle', users: NO_USERS }

export function useUserSearch(open: boolean, query: string): UserSearchState {
  const [answer, setAnswer] = useState<SearchAnswer | null>(null)
  useEffect(() => {
    const client = getSupabaseClient()
    if (!open || client === null) return
    let current = true
    const timer = setTimeout(() => {
      searchUsers(client, query, USER_SEARCH_LIMIT)
        .then((users) => current && setAnswer({ query, status: 'ready', users }))
        .catch(() => current && setAnswer({ query, status: 'error', users: NO_USERS }))
    }, USER_SEARCH_DELAY_MS)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [open, query])
  if (!open) return IDLE
  if (answer === null || answer.query !== query) return { status: 'searching', users: answer?.users ?? NO_USERS }
  return { status: answer.status, users: answer.users }
}
