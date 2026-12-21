import { useEffect, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'

import { listenToInbox, type InboxSignal, type LiveStatus } from '../data/support-admin-live'

export interface LiveSignal extends InboxSignal {
  n: number
}

export function useSupportLive(enabled: boolean): { live: LiveStatus; signal: LiveSignal | null } {
  const [live, setLive] = useState<LiveStatus>('connecting')
  const [signal, setSignal] = useState<LiveSignal | null>(null)
  useEffect(() => {
    const client = getSupabaseClient()
    if (!enabled || client === null) return
    return listenToInbox(
      client,
      (next) => setSignal((current) => ({ ...next, n: (current?.n ?? 0) + 1 })),
      setLive,
    )
  }, [enabled])
  return { live: enabled && getSupabaseClient() !== null ? live : 'lost', signal }
}
