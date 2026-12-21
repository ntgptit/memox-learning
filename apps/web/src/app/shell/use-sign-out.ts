import { useState } from 'react'

import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { useAppSync } from '../providers/sync-context'

const log = createLogger('sign-out')

export function useSignOut() {
  const t = useT()
  const toast = useToast()
  const sync = useAppSync()
  const [pending, setPending] = useState<number | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  const signOut = async () => {
    setSigningOut(true)
    try {
      await sync.signOut()
    } catch (error) {
      log.warn('signing out failed', error)
      toast.add({ title: t('auth.signOut.failed'), type: 'error', priority: 'high' })
    } finally {
      setSigningOut(false)
      setPending(null)
    }
  }
  const askThenSignOut = async () => {
    const count = await sync.pendingChangeCount()
    if (count > 0) setPending(count)
    else await signOut()
  }

  return {
    pending,
    signingOut,
    start: () => void askThenSignOut(),
    confirm: () => void signOut(),
    dismiss: () => {
      if (!signingOut) setPending(null)
    },
  }
}
