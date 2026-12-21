import type { Logger } from '@/shared/logging/logger'

import type { PushRegistration } from './push-registration'

type Unsubscribe = () => void

export interface PushDeviceSyncDeps {
  registration: Pick<PushRegistration, 'state' | 'enable'>
  onResume: (listener: () => void) => Unsubscribe
  onSubscriptionChange: (listener: () => void) => Unsubscribe
  logger: Pick<Logger, 'warn'>
}

export function startPushDeviceSync(deps: PushDeviceSyncDeps): Unsubscribe {
  let stopped = false
  let queue: Promise<void> = Promise.resolve()

  const registerIfGranted = async () => {
    if (stopped) return
    const state = await deps.registration.state()
    if (stopped || state !== 'granted') return
    await deps.registration.enable()
  }
  const reconcile = () => {
    queue = queue.then(registerIfGranted).catch((error: unknown) => deps.logger.warn('registering this device for push failed', error))
  }

  reconcile()
  const stops = [deps.onResume(reconcile), deps.onSubscriptionChange(reconcile)]
  return () => {
    stopped = true
    for (const stop of stops) stop()
  }
}
