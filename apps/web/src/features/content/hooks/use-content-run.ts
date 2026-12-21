import { useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

const log = createLogger('admin-content')

type Client = NonNullable<ReturnType<typeof getSupabaseClient>>

export function useContentRun(onDone: () => void, failed: (error: unknown) => string) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const run = (action: (client: Client) => Promise<unknown>, done: string | (() => string), after?: () => void): Promise<boolean> => {
    const client = getSupabaseClient()
    if (client === null) return Promise.resolve(false)
    setBusy(true)
    return action(client)
      .then(
        (result) => {
          toast.add({ title: typeof done === 'string' ? done : done(), type: 'success' })
          after?.()
          onDone()
          return result
        },
        (error: unknown) => {
          log.warn('a content action failed', error)
          toast.add({ title: failed(error), type: 'error', priority: 'high' })
          return false as const
        },
      )
      .then((result) => result !== false)
      .finally(() => setBusy(false))
  }
  return { busy, run }
}

