import { useIntl } from 'react-intl'

import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import type { SyncStatus } from '@/shared/ui/app/sync-status'

import type { InboxItem } from '../domain/inbox'
import { describeNotification } from '../domain/notification-view'
import { relativeTimeParts } from '../domain/relative-time'
import { useNotificationsPage } from '../hooks/use-notifications-page'
import { InboxView, type InboxSection } from '../ui/inbox-view'
import type { NotificationRowModel } from '../ui/notification-row'

const SYNC_WORDS: Readonly<Record<SyncStatus, MessageId>> = {
  synced: 'sync.synced',
  syncing: 'sync.syncing',
  offline: 'sync.offline',
  localOnly: 'sync.localOnly',
  error: 'sync.error',
}

export function NotificationsScreen({ syncStatus }: { syncStatus: SyncStatus | undefined }) {
  const t = useT()
  const intl = useIntl()
  const page = useNotificationsPage(syncStatus)
  const { inbox, groups, now } = page

  const rowOf = (item: InboxItem): NotificationRowModel => {
    const text = describeNotification(item)
    const age = relativeTimeParts(item.updatedAt, now)
    return {
      id: item.id,
      category: item.category,
      title: t(text.id, text.values),
      when: intl.formatRelativeTime(age.value, age.unit, { numeric: 'auto' }),
      unread: !item.read,
      waiting: item.waiting,
    }
  }
  const sections: { id: InboxSection; rows: NotificationRowModel[] }[] = [
    { id: 'waiting', rows: groups.waiting.map(rowOf) },
    { id: 'unread', rows: groups.unread.map(rowOf) },
    { id: 'earlier', rows: groups.earlier.map(rowOf) },
  ]
  const byId = new Map(inbox.items.map((item) => [item.id, item]))

  return (
    <InboxView
      status={inbox.status}
      online={page.online}
      syncProblem={page.syncNotification && syncStatus !== undefined ? t(SYNC_WORDS[syncStatus]) : null}
      sections={sections}
      categories={page.categories}
      category={page.category}
      unreadBy={page.unreadBy}
      unreadCount={page.unreadCount}
      unreadOnly={page.unreadOnly}
      hasUnread={inbox.items.some((item) => !item.read)}
      gone={page.gone}
      onCategory={page.setCategory}
      onUnreadOnly={page.setUnreadOnly}
      onOpen={(id) => {
        const item = byId.get(id)
        if (item !== undefined) page.openItem(item)
      }}
      onReadAll={inbox.readAll}
      onCloseGone={page.closeGone}
    />
  )
}
