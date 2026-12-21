import { useEffect } from 'react'

import { appLifecycle } from '@/infrastructure/capacitor/app-lifecycle'
import { startPushDeviceSync } from '@/infrastructure/push/push-device-sync'
import { pushRegistration } from '@/infrastructure/push/push-registration'
import { onServiceWorkerMessage } from '@/infrastructure/push/service-worker-messages'
import { createLogger } from '@/shared/logging/logger'

const log = createLogger('push-device-sync')

function onResume(listener: () => void): () => void {
  const stopApp = appLifecycle.onActiveChange((active) => {
    if (active) listener()
  })
  const visible = () => {
    if (document.visibilityState === 'visible') listener()
  }
  document.addEventListener('visibilitychange', visible)
  return () => {
    stopApp()
    document.removeEventListener('visibilitychange', visible)
  }
}

export function PushDeviceSync({ ownerId }: { ownerId: string }) {
  useEffect(
    () =>
      startPushDeviceSync({
        registration: pushRegistration,
        onResume,
        onSubscriptionChange: (listener) => onServiceWorkerMessage('push-subscription-changed', listener),
        logger: log,
      }),
    [ownerId],
  )
  return null
}
