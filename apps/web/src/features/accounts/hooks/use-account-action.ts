import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { errorCode } from '@/shared/errors/error-code'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

const log = createLogger('admin-user')

export function useAccountAction(defaultAfter: () => void) {
  const t = useT()
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  const run = useCallback(
    (action: (client: SupabaseClient) => Promise<void>, done: string, after: () => void = defaultAfter): Promise<boolean> => {
      const client = getSupabaseClient()
      if (client === null) return Promise.resolve(false)
      setBusy(true)
      return action(client)
        .then(
          () => {
            toast.add({ title: done, type: 'success' })
            after()
            return true
          },
          (error: unknown) => {
            log.warn('an account action failed', error)
            const code = errorCode(error)
            const message = code === '42501' ? t('admin.users.failed.forbidden') : code === '23514' ? t('admin.users.failed.rule') : t('admin.users.failed')
            toast.add({ title: message, type: 'error', priority: 'high' })
            return false
          },
        )
        .finally(() => setBusy(false))
    },
    [defaultAfter, t, toast],
  )
  return { run, busy }
}
