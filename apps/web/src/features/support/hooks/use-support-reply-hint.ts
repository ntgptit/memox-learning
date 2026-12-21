import { useEffect, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { createLogger } from '@/shared/logging/logger'

const log = createLogger('support-reply-hint')
const KEY = 'studybloom.support.replyHint'

function cached(): string {
  try {
    return globalThis.localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

export function useSupportReplyHint(): string {
  const [hint, setHint] = useState(cached)
  useEffect(() => {
    const client = getSupabaseClient()
    if (client === null) return
    let cancelled = false
    client.rpc('fc_admin_get_public_settings').then(
      ({ data, error }) => {
        if (cancelled || error !== null) return
        const raw = (data as Record<string, unknown> | null)?.['support.reply_hint']
        const value = typeof raw === 'string' ? raw.trim() : ''
        setHint(value)
        try {
          globalThis.localStorage.setItem(KEY, value)
        } catch {
        }
      },
      (error: unknown) => log.warn('reading the reply hint failed', error),
    )
    return () => {
      cancelled = true
    }
  }, [])
  return hint
}
