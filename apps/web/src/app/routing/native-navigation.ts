import type { AnyRouter } from '@tanstack/react-router'

import { isReminderTap } from '@/features/srs'
import { appLifecycle, type Unsubscribe } from '@/infrastructure/capacitor/app-lifecycle'
import { deepLinkPath } from '@/infrastructure/capacitor/deep-link'
import { localNotifications, type LocalNotificationsApi } from '@/infrastructure/capacitor/local-notifications'
import { nativePush, type NativePushApi } from '@/infrastructure/capacitor/push-notifications'
import { createLogger } from '@/shared/logging/logger'

import { isNotificationIntentDestination, notificationIntents, type NotificationIntentBuffer, type NotificationIntentInput } from './notification-intent-buffer'

const log = createLogger('native-navigation')

export const DEEP_LINK_PATHS = ['/auth/callback'] as const

const OPEN_OVERLAY = [...['dialog', 'alertdialog', 'menu', 'listbox'].map((role) => `[role="${role}"][data-open]`), 'dialog[open]'].join(',')

export type BackAction = 'close-overlay' | 'back' | 'exit'

export function backAction({ overlayOpen, canGoBack }: { overlayOpen: boolean; canGoBack: boolean }): BackAction {
  if (overlayOpen) return 'close-overlay'
  return canGoBack ? 'back' : 'exit'
}

export function hasOpenOverlay(doc: Document): boolean {
  return doc.querySelector(OPEN_OVERLAY) !== null
}

export function closeTopOverlay(doc: Document): void {
  const target = doc.activeElement ?? doc.body
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }))
}

type IntentSink = Pick<NotificationIntentBuffer, 'push'>

function epochMs(text: string | undefined): number | undefined {
  if (text === undefined || !/^\d+$/.test(text)) return undefined
  const value = Number(text)
  return Number.isSafeInteger(value) ? value : undefined
}

export function reminderIntentFromTap(extra: Readonly<Record<string, string>>): NotificationIntentInput {
  const intent: NotificationIntentInput = { kind: 'reminder', destination: '/study' }
  if (typeof extra.ownerId === 'string' && extra.ownerId !== '') intent.ownerId = extra.ownerId
  const slotAt = epochMs(extra.slotAt)
  if (slotAt !== undefined) intent.slotAt = slotAt
  const triggerDueAt = epochMs(extra.triggerDueAt)
  if (triggerDueAt !== undefined) intent.triggerDueAt = triggerDueAt
  return intent
}

export function followNotificationTaps(intents: IntentSink, notifications: LocalNotificationsApi = localNotifications): Unsubscribe {
  return notifications.onTap((extra) => {
    if (isReminderTap(extra)) intents.push(reminderIntentFromTap(extra))
  })
}

export function followPushTaps(intents: IntentSink, push: NativePushApi = nativePush): Unsubscribe {
  return push.onTap((url) => {
    if (isNotificationIntentDestination(url) && url !== '/study') intents.push({ kind: 'push', destination: url })
  })
}

export function installNativeNavigation(router: AnyRouter, doc: Document = document): Unsubscribe {
  const open = (url: string) => {
    void router.navigate({ href: deepLinkPath(url, DEEP_LINK_PATHS) }).catch((error: unknown) => log.error('opening a link failed', error))
  }
  void appLifecycle
    .launchUrl()
    .then((url) => {
      if (url !== null) open(url)
    })
    .catch((error: unknown) => log.warn('reading the launch link failed', error))

  const stopLinks = appLifecycle.onUrlOpen(open)
  const stopTaps = followNotificationTaps(notificationIntents)
  const stopPushTaps = followPushTaps(notificationIntents)
  const stopBack = appLifecycle.onBackButton(() => {
    const action = backAction({ overlayOpen: hasOpenOverlay(doc), canGoBack: router.history.canGoBack() })
    if (action === 'close-overlay') closeTopOverlay(doc)
    else if (action === 'back') router.history.back()
    else appLifecycle.exit()
  })
  return () => {
    stopLinks()
    stopTaps()
    stopPushTaps()
    stopBack()
  }
}
