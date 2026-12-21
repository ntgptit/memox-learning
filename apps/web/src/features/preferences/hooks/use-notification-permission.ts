import { useEffect, useState } from 'react'

import { appLifecycle } from '@/infrastructure/capacitor/app-lifecycle'
import { localNotifications, type LocalNotificationsApi, type NotificationPermission } from '@/infrastructure/capacitor/local-notifications'
import { createLogger } from '@/shared/logging/logger'

const log = createLogger('notification-permission')

export type PermissionState = NotificationPermission | 'unknown'

export function useNotificationPermission(notifications: LocalNotificationsApi = localNotifications): PermissionState {
  const [permission, setPermission] = useState<PermissionState>('unknown')
  useEffect(() => {
    let alive = true
    const read = () => {
      notifications
        .permission()
        .then((value) => alive && setPermission(value))
        .catch((error: unknown) => log.warn('reading the notification permission failed', error))
    }
    read()
    const stop = appLifecycle.onActiveChange((active) => active && read())
    return () => {
      alive = false
      stop()
    }
  }, [notifications])
  return permission
}
