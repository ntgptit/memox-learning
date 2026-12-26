import { useEffect, useRef } from 'react'

import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

const log = createLogger('pwa')
const INSTALL_TOAST_ID = 'pwa-install'
const DISMISSED_KEY = 'studybloom.pwa-install-dismissed-at'
export const INSTALL_SNOOZE_MS = 30 * 24 * 60 * 60 * 1000

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export interface PwaInstallEnvironment {
  target: Pick<Window, 'addEventListener' | 'removeEventListener'>
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | undefined
  isStandalone: () => boolean
  now: () => number
  takePendingPrompt?: () => BeforeInstallPromptEvent | null
}

type PwaPromptWindow = Window & { __pwaInstallPrompt?: BeforeInstallPromptEvent | null }

function takeBrowserPendingPrompt(): BeforeInstallPromptEvent | null {
  const win = window as PwaPromptWindow
  const pending = win.__pwaInstallPrompt ?? null
  win.__pwaInstallPrompt = null
  return pending
}

function browserEnvironment(): PwaInstallEnvironment {
  return {
    target: window,
    storage: safeLocalStorage(),
    isStandalone: () => window.matchMedia('(display-mode: standalone)').matches,
    now: () => Date.now(),
    takePendingPrompt: takeBrowserPendingPrompt,
  }
}

function safeLocalStorage(): Storage | undefined {
  try {
    return window.localStorage
  } catch {
    return undefined
  }
}

function isSnoozed(env: PwaInstallEnvironment): boolean {
  try {
    const dismissedAt = Number(env.storage?.getItem(DISMISSED_KEY))
    if (!dismissedAt) return false
    return env.now() - dismissedAt < INSTALL_SNOOZE_MS
  } catch {
    return false
  }
}

function writeSnooze(env: PwaInstallEnvironment, value: number | null) {
  try {
    if (value === null) {
      env.storage?.removeItem(DISMISSED_KEY)
      return
    }
    env.storage?.setItem(DISMISSED_KEY, String(value))
  } catch {
  }
}

export function PwaInstallPrompt({ environment }: { environment?: PwaInstallEnvironment }) {
  const t = useT()
  const toast = useToast()

  const latest = useRef({ t, toast })
  useEffect(() => {
    latest.current = { t, toast }
  })

  useEffect(() => {
    const env = environment ?? browserEnvironment()
    const offer = {
      deferred: null as BeforeInstallPromptEvent | null,
      closingAfterPrompt: false,
    }

    async function install() {
      const event = offer.deferred
      if (event === null) return
      offer.deferred = null
      offer.closingAfterPrompt = true
      latest.current.toast.close(INSTALL_TOAST_ID)
      try {
        await event.prompt()
        const { outcome } = await event.userChoice
        log.info('install prompt answered', { outcome })
        if (outcome === 'dismissed') writeSnooze(env, env.now())
      } catch (error: unknown) {
        log.warn('install prompt failed', error)
      }
    }

    function onBeforeInstallPrompt(event: Event) {
      event.preventDefault()
      env.takePendingPrompt?.()
      if (env.isStandalone() || isSnoozed(env)) return
      const alreadyShown = offer.deferred !== null
      offer.deferred = event as BeforeInstallPromptEvent
      if (alreadyShown) return

      const { t: translate, toast: toasts } = latest.current
      offer.closingAfterPrompt = false
      toasts.add({
        id: INSTALL_TOAST_ID,
        title: translate('pwa.installTitle'),
        description: translate('pwa.installBody'),
        type: 'info',
        timeout: 0,
        actionProps: { children: translate('pwa.install'), onClick: () => void install() },
        onClose: () => {
          if (offer.closingAfterPrompt) return
          offer.deferred = null
          writeSnooze(env, env.now())
        },
      })
    }

    function onInstalled() {
      env.takePendingPrompt?.()
      offer.deferred = null
      offer.closingAfterPrompt = true
      writeSnooze(env, null)
      latest.current.toast.close(INSTALL_TOAST_ID)
    }

    env.target.addEventListener('beforeinstallprompt', onBeforeInstallPrompt)
    env.target.addEventListener('appinstalled', onInstalled)
    const pending = env.takePendingPrompt?.() ?? null
    if (pending !== null) onBeforeInstallPrompt(pending)
    return () => {
      env.target.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt)
      env.target.removeEventListener('appinstalled', onInstalled)
    }
  }, [environment])

  return null
}
