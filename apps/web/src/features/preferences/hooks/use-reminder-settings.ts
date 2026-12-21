import { useState } from 'react'

import type { ReminderWindowSetting } from '@/features/srs'
import { localNotifications, type LocalNotificationsApi } from '@/infrastructure/capacitor/local-notifications'
import { openNotificationSettings } from '@/infrastructure/capacitor/system-settings'
import type { TableChangeSource } from '@/shared/hooks/use-live-read'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import { createLogger } from '@/shared/logging/logger'

import { useNotificationPermission } from './use-notification-permission'
import { usePreferences, usePreferenceValues } from './use-preferences'

const log = createLogger('reminder-settings')

type LocalDatabase = SqlDatabase & TableChangeSource

export interface UseReminderSettingsInput {
  database: LocalDatabase | null
  ownerId: string
  notifications?: LocalNotificationsApi
  openSettings?: () => Promise<boolean>
}

export function useReminderSettings({ database, ownerId, notifications = localNotifications, openSettings = openNotificationSettings }: UseReminderSettingsInput) {
  const { read, save } = usePreferences(database, ownerId)
  const permission = useNotificationPermission(notifications)
  const [edited, setEdited] = useState<ReminderWindowSetting[] | null>(null)
  const stored = read.status === 'ready' ? read.data['reminder.windows'] : null
  const storedKey = JSON.stringify(stored)
  const [seenKey, setSeenKey] = useState(storedKey)
  if (seenKey !== storedKey) {
    setSeenKey(storedKey)
    if (edited !== null && JSON.stringify(edited) === storedKey) setEdited(null)
  }
  if (read.status !== 'ready' || stored === null || database === null) return null

  const saveWindows = (next: ReminderWindowSetting[] | null) => {
    if (next === null) return
    setEdited(next)
    save('reminder.windows', next, () => setEdited(null))
  }
  const toggle = (checked: boolean) => {
    save('reminder.enabled', checked)
    if (checked && permission === 'prompt') notifications.requestPermission().catch((error: unknown) => log.warn('asking for the notification permission failed', error))
  }
  const open = () => {
    openSettings().catch((error: unknown) => log.warn('opening the system settings failed', error))
  }
  return { enabled: read.data['reminder.enabled'], denied: permission === 'denied', windows: edited ?? stored, toggle, saveWindows, open }
}

export function useReminderStatus(database: LocalDatabase | null, notifications: LocalNotificationsApi = localNotifications) {
  const read = usePreferenceValues(database)
  const permission = useNotificationPermission(notifications)
  return { read, permission }
}
