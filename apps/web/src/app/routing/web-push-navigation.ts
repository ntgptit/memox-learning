import { onServiceWorkerMessage, type ServiceWorkerMessage } from '@/infrastructure/push/service-worker-messages'

import { intentFromAppPath, type NotificationIntentBuffer } from './notification-intent-buffer'

type Unsubscribe = () => void

type MessageSource = Parameters<typeof onServiceWorkerMessage>[2]

export function followWebPushClicks(intents: Pick<NotificationIntentBuffer, 'push'>, source?: MessageSource): Unsubscribe {
  const open = (message: ServiceWorkerMessage) => {
    const intent = intentFromAppPath(message.url)
    if (intent !== null) intents.push(intent)
  }
  return source === undefined ? onServiceWorkerMessage('push-navigate', open) : onServiceWorkerMessage('push-navigate', open, source)
}
