import { useRouter } from '@tanstack/react-router'
import { useEffect } from 'react'

import { queueReminderReceipt, reminderDeviceState } from '@/features/srs'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { createLogger } from '@/shared/logging/logger'

import { notificationIntents, type NotificationIntent } from '../routing/notification-intent-buffer'
import { startNotificationIntentRunner, type NotificationIntentProgress } from '../routing/notification-intent-processor'

const log = createLogger('notification-intents')

const intentProgress = new Map<string, NotificationIntentProgress>()

function storedSlot(intent: NotificationIntent) {
  if (intent.ownerId === undefined || intent.slotAt === undefined) return {}
  const slot = reminderDeviceState.slot(intent.ownerId, intent.slotAt)
  return slot === null ? {} : { total: slot.total, decks: slot.decks }
}

export function NotificationIntentRunner({ ownerId }: { ownerId: string }) {
  const database = useLocalDatabase()
  const router = useRouter()

  useEffect(() => {
    if (database === null) return
    return startNotificationIntentRunner({
      buffer: notificationIntents,
      ownerId,
      recordOpened: (intent) =>
        queueReminderReceipt(database, {
          kind: 'opened',
          at: new Date(),
          ownerId: intent.ownerId,
          notificationId: intent.notificationId,
          triggerDueAt: intent.triggerDueAt,
          slotAt: intent.slotAt,
          ...storedSlot(intent),
        }),
      navigate: (destination) => router.navigate({ to: destination }),
      logger: log,
      progress: intentProgress,
    })
  }, [database, ownerId, router])

  return null
}
