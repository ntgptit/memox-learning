import { useEffect, useMemo, useRef, useState } from 'react'

import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import type { SyncStatus } from '@/shared/ui/app/sync-status'

import { filterByCategory, filterCategories, groupInbox } from '../domain/inbox'
import { syncIsNotification } from '../domain/sync-notification'
import { useInbox } from './use-inbox'
import { useMinuteClock } from './use-minute-clock'
import { useOpenNotification } from './use-open-notification'

export function useNotificationsPage(syncStatus: SyncStatus | undefined) {
  const online = useOnlineStatus()
  const inbox = useInbox()
  const [category, setCategory] = useState<string | null>(null)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const { open: openItem, gone, closeGone } = useOpenNotification(inbox)
  const now = useMinuteClock()
  const seen = useRef(false)
  useEffect(() => {
    if (inbox.status !== 'ready' || seen.current) return
    seen.current = true
    inbox.open()
  }, [inbox])

  const categories = useMemo(() => filterCategories(inbox.items), [inbox.items])
  const filteredItems = useMemo(() => {
    const byCategory = filterByCategory(inbox.items, category)
    return unreadOnly ? byCategory.filter((item) => !item.read || item.waiting) : byCategory
  }, [inbox.items, category, unreadOnly])
  const groups = useMemo(() => groupInbox(filteredItems), [filteredItems])
  const visible = groups.waiting.length + groups.unread.length + groups.earlier.length
  const syncNotification = category === null && !unreadOnly && syncIsNotification(syncStatus)
  const unreadBy = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const item of inbox.items) if (!item.read || item.waiting) counts[item.category] = (counts[item.category] ?? 0) + 1
    return counts
  }, [inbox.items])
  const unreadCount = useMemo(() => inbox.items.filter((item) => !item.read || item.waiting).length, [inbox.items])

  return {
    online,
    inbox,
    category,
    setCategory,
    unreadOnly,
    setUnreadOnly,
    openItem,
    gone,
    closeGone,
    now,
    categories,
    groups,
    visible,
    syncNotification,
    unreadBy,
    unreadCount,
  }
}

export type NotificationsPage = ReturnType<typeof useNotificationsPage>
