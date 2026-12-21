import { Link } from '@tanstack/react-router'
import { BellIcon } from 'lucide-react'

import { buttonVariants } from '@/components/ui/button'
import { useInbox } from '@/features/notifications'
import { useT } from '@/shared/hooks/use-t'
import type { MessageId } from '@/l10n/messages'
import { NotificationDot } from '@/shared/ui'
import type { SyncStatus } from '@/shared/ui/app/sync-status'

const STATUS_LABEL: Readonly<Record<SyncStatus, MessageId>> = {
  synced: 'sync.synced',
  syncing: 'sync.syncing',
  offline: 'sync.offline',
  localOnly: 'sync.localOnly',
  error: 'sync.error',
}

export function NotificationBell({ notice }: { notice: SyncStatus | undefined }) {
  const t = useT()
  const { badge } = useInbox()
  const unseen = badge.value > 0
  const label =
    notice !== undefined
      ? t('nav.bell.sync', { status: t(STATUS_LABEL[notice]) })
      : unseen
        ? t('nav.bell.unseen', { count: badge.overflow ? `${badge.value}+` : badge.value })
        : t('nav.notifications')
  return (
    <Link to="/notifications" aria-label={label} className={buttonVariants({ variant: 'quiet', size: 'icon', className: 'relative' })}>
      <BellIcon aria-hidden="true" />
      {unseen || notice !== undefined ? <NotificationDot /> : null}
    </Link>
  )
}
