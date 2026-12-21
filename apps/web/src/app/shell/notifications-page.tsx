import { NotificationsScreen } from '@/features/notifications/screens/notifications-screen'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'

import { useAppSync } from '../providers/sync-context'

import { syncStatusOf } from './sync-status-of'

export function NotificationsPage() {
  const { state } = useAppSync()
  const online = useOnlineStatus()
  return <NotificationsScreen syncStatus={syncStatusOf(state, null, online)} />
}
