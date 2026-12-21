import { useEffect } from 'react'

import { startReminderActivity } from '@/features/srs'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { deviceTimeZone } from '@/shared/lib/dates'
import { onUserInteraction } from '@/shared/lib/user-interaction'
import { createLogger } from '@/shared/logging/logger'

const log = createLogger('reminder-activity')

function localStorageOrNull(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function ReminderActivity({ ownerId }: { ownerId: string }) {
  useEffect(() => {
    const supabase = getSupabaseClient()
    if (supabase === null) return
    return startReminderActivity({
      ownerId,
      touch: async (timeZone) => {
        const { error } = await supabase.rpc('fc_srs_touch_activity', { p_time_zone: timeZone })
        if (error !== null) throw error
      },
      storage: localStorageOrNull(),
      now: () => Date.now(),
      isOnline: () => navigator.onLine,
      timeZone: deviceTimeZone,
      onInteraction: onUserInteraction,
      logger: log,
    })
  }, [ownerId])
  return null
}
