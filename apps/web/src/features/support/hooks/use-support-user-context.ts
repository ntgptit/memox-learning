import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'

import { readAdminUser, type AdminUserDetail } from '@/features/accounts'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { createLogger } from '@/shared/logging/logger'

import { readSupportUserLogs, SupportContextDenied, type SupportUserLog } from '../data/support-user-context'

const log = createLogger('support-user-context')

export type SupportContextPart<T> = { status: 'idle' } | { status: 'loading' } | { status: 'denied' } | { status: 'error' } | { status: 'ready'; value: T }

export interface SupportUserContext {
  profile: SupportContextPart<AdminUserDetail | null>
  logs: SupportContextPart<readonly SupportUserLog[]>
  reload: () => void
}

interface Held<T> {
  key: string
  part: SupportContextPart<T>
}

function useContextPart<T>(userId: string | null, reloads: number, read: (client: SupabaseClient, userId: string) => Promise<T>, what: string): SupportContextPart<T> {
  const [held, setHeld] = useState<Held<T> | null>(null)
  const key = userId === null ? '' : `${userId}#${reloads}`

  useEffect(() => {
    const client = getSupabaseClient()
    if (userId === null || client === null) return
    let current = true
    read(client, userId).then(
      (value) => {
        if (current) setHeld({ key, part: { status: 'ready', value } })
      },
      (error: unknown) => {
        if (!current) return
        if (error instanceof SupportContextDenied) {
          setHeld({ key, part: { status: 'denied' } })
          return
        }
        log.warn(`reading ${what} failed`, error)
        setHeld({ key, part: { status: 'error' } })
      },
    )
    return () => {
      current = false
    }
  }, [key, read, userId, what])

  if (userId === null) return { status: 'idle' }
  if (getSupabaseClient() === null) return { status: 'error' }
  return held?.key === key ? held.part : { status: 'loading' }
}

async function readProfile(client: SupabaseClient, userId: string): Promise<AdminUserDetail | null> {
  try {
    return await readAdminUser(client, userId)
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === '42501') throw new SupportContextDenied('profile')
    throw error
  }
}

const readLogs = (client: SupabaseClient, userId: string) => readSupportUserLogs(client, userId, new Date())

export function useSupportUserContext(userId: string | null): SupportUserContext {
  const [reloads, setReloads] = useState(0)
  const profile = useContextPart(userId, reloads, readProfile, 'the learner profile')
  const logs = useContextPart(userId, reloads, readLogs, 'the learner device logs')
  const reload = useCallback(() => setReloads((count) => count + 1), [])
  return { profile, logs, reload }
}
