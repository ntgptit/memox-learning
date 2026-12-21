import { useEffect, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { createLogger } from '@/shared/logging/logger'

const log = createLogger('support-enabled')
const KEY = 'studybloom.support.enabled'

function cached(): boolean {
  try {
    return globalThis.localStorage.getItem(KEY) === 'true'
  } catch {
    return false
  }
}

export function useSupportEnabled(): boolean {
  const [enabled, setEnabled] = useState(cached)
  useEffect(() => {
    const client = getSupabaseClient()
    if (client === null) return
    let cancelled = false
    client.rpc('fc_admin_get_public_settings').then(
      ({ data, error }) => {
        if (cancelled || error !== null) return
        const value = (data as Record<string, unknown> | null)?.['support.enabled'] === true
        setEnabled(value)
        try {
          globalThis.localStorage.setItem(KEY, String(value))
        } catch {
        }
      },
      (error: unknown) => log.warn('reading the support switch failed', error),
    )
    return () => {
      cancelled = true
    }
  }, [])
  return enabled
}
