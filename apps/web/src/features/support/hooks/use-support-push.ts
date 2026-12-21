import { useCallback, useEffect, useState } from 'react'

import { pushRegistration, type PushRegistration, type PushState } from '@/infrastructure/push/push-registration'
import { createLogger } from '@/shared/logging/logger'

const log = createLogger('support-push')

export type SupportPushState = PushState | 'checking'

export interface SupportPush {
  state: SupportPushState
  failed: boolean
  enable: () => void
}

export function useSupportPush(registration: PushRegistration = pushRegistration): SupportPush {
  const [state, setState] = useState<SupportPushState>('checking')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      let permission: PushState | null = null
      try {
        permission = await registration.state()
        if (cancelled) return
        const next = permission === 'granted' ? await registration.enable() : permission
        if (!cancelled) setState(next)
      } catch (error) {
        log.warn('registering this device for push failed', error)
        if (cancelled) return
        setState(permission ?? 'unavailable')
        setFailed(permission === 'granted')
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [registration])

  const enable = useCallback(() => {
    setFailed(false)
    registration.enable().then(setState, (error: unknown) => {
      log.warn('turning push on failed', error)
      setFailed(true)
    })
  }, [registration])

  return { state, failed, enable }
}
