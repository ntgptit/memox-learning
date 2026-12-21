import { useEffect, useRef } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { reloadIntoNewBuild } from './reload-latest'
import { watchForUpdates } from './watch-for-updates'

const log = createLogger('pwa')
const UPDATE_TOAST_ID = 'pwa-update'
const OFFLINE_TOAST_ID = 'pwa-offline-ready'
export const RELOAD_FALLBACK_MS = 1500

export interface PwaRegistration {
  needRefresh: [boolean, (value: boolean) => void]
  offlineReady: [boolean, (value: boolean) => void]
  updateServiceWorker: (reloadPage?: boolean) => Promise<void>
}

function useServiceWorker(): PwaRegistration {
  const stopWatch = useRef<(() => void) | null>(null)
  const markRefresh = useRef<((value: boolean) => void) | null>(null)
  useEffect(
    () => () => {
      stopWatch.current?.()
      stopWatch.current = null
    },
    [],
  )
  const registration = useRegisterSW({
    onRegisteredSW: (_url: string, reg: ServiceWorkerRegistration | undefined) => {
      if (reg === undefined) return
      stopWatch.current?.()
      stopWatch.current = watchForUpdates(reg, document, globalThis, () => markRefresh.current?.(true))
    },
    onRegisterError: (error: unknown) => log.warn('service worker registration failed', error),
  })
  useEffect(() => {
    markRefresh.current = registration.needRefresh[1]
  }, [registration.needRefresh])
  return registration
}

export function PwaUpdatePrompt({
  useRegistration = useServiceWorker,
  reload = reloadIntoNewBuild,
}: {
  useRegistration?: () => PwaRegistration
  reload?: () => Promise<void>
}) {
  const t = useT()
  const toast = useToast()
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegistration()

  const reloading = useRef(false)
  const fallbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const latest = useRef({ t, toast, updateServiceWorker, setNeedRefresh, setOfflineReady, reload })
  useEffect(() => {
    latest.current = { t, toast, updateServiceWorker, setNeedRefresh, setOfflineReady, reload }
  })

  useEffect(
    () => () => {
      if (fallbackTimer.current !== null) clearTimeout(fallbackTimer.current)
    },
    [],
  )

  useEffect(() => {
    if (!needRefresh) return
    const { t: translate, toast: toasts, updateServiceWorker: update, setNeedRefresh: setNeed } = latest.current
    const applyUpdate = () => {
      if (reloading.current) return
      reloading.current = true
      const runFallback = () => {
        if (fallbackTimer.current !== null) {
          clearTimeout(fallbackTimer.current)
          fallbackTimer.current = null
        }
        void latest.current.reload().catch((error: unknown) => log.error('reloading into the new version failed', error))
      }
      fallbackTimer.current = setTimeout(runFallback, RELOAD_FALLBACK_MS)
      void update(true).catch((error: unknown) => {
        log.error('activating the new version failed', error)
        runFallback()
      })
    }
    toasts.add({
      id: UPDATE_TOAST_ID,
      title: translate('pwa.updateTitle'),
      description: translate('pwa.updateBody'),
      type: 'info',
      timeout: 0,
      actionProps: {
        children: translate('pwa.reload'),
        onClick: applyUpdate,
      },
      onClose: () => setNeed(false),
    })
  }, [needRefresh])

  useEffect(() => {
    if (!offlineReady) return
    const { t: translate, toast: toasts, setOfflineReady: setReady } = latest.current
    toasts.add({ id: OFFLINE_TOAST_ID, title: translate('pwa.offlineReady'), type: 'success', onClose: () => setReady(false) })
  }, [offlineReady])

  return null
}
