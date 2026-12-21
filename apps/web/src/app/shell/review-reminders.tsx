import { useEffect, useRef } from 'react'

import { readPreferences } from '@/features/preferences'
import {
  createReminderReplanner,
  hasCompletedStudySession,
  REMINDER_REPLAN_THROTTLE_MS,
  REMINDER_SESSION_TABLES,
  REMINDER_SOURCE_TABLES,
  reminderDeviceState,
  reminderTexts,
  startReminderLifecycle,
} from '@/features/srs'
import { appLifecycle } from '@/infrastructure/capacitor/app-lifecycle'
import { localNotifications } from '@/infrastructure/capacitor/local-notifications'
import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useT } from '@/shared/hooks/use-t'
import { onUserInteraction } from '@/shared/lib/user-interaction'
import { createLogger } from '@/shared/logging/logger'

const log = createLogger('review-reminders')

export function ReviewReminders({ database, ownerId }: { database: LocalDatabase | null; ownerId: string }) {
  const t = useT()
  const translate = useRef(t)
  useEffect(() => {
    translate.current = t
  })

  useEffect(() => {
    if (database === null || !localNotifications.available) return
    const replanner = createReminderReplanner({
      ownerId,
      database,
      notifications: localNotifications,
      deviceState: reminderDeviceState,
      readSetting: async () => {
        const values = await readPreferences(database)
        return { enabled: values['reminder.enabled'], windows: values['reminder.windows'] }
      },
      texts: () => reminderTexts(translate.current),
      now: () => new Date(),
      logger: log,
    })
    const watch = (tables: readonly string[], throttleMs: number) => (listener: () => void) =>
      database.onChangeWithCallback({ onChange: listener, onError: (error) => log.warn('watching tables for reminders failed', error) }, { tables: [...tables], throttleMs })
    return startReminderLifecycle({
      replanner,
      deviceState: reminderDeviceState,
      onActiveChange: appLifecycle.onActiveChange,
      onSourceChange: watch(REMINDER_SOURCE_TABLES, REMINDER_REPLAN_THROTTLE_MS),
      onSessionChange: watch(REMINDER_SESSION_TABLES, REMINDER_REPLAN_THROTTLE_MS),
      onInteraction: onUserInteraction,
      hasCompletedSession: () => hasCompletedStudySession(database),
      permission: localNotifications.permission,
      requestPermission: localNotifications.requestPermission,
      now: () => new Date(),
      logger: log,
    })
  }, [database, ownerId])

  return null
}
