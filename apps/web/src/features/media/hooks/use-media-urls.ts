import { useEffect, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { createLogger } from '@/shared/logging/logger'

import { readMediaUrl } from '../data/media-admin'

const log = createLogger('admin-media-urls')

export function useMediaUrls(ids: readonly string[]): Readonly<Record<string, string>> {
  const [urls, setUrls] = useState<Record<string, string>>({})
  const key = ids.join(',')
  useEffect(() => {
    const client = getSupabaseClient()
    if (client === null) return
    const wanted = ids.filter((id) => urls[id] === undefined)
    if (wanted.length === 0) return
    let cancelled = false
    for (const id of wanted) {
      readMediaUrl(client, id).then(
        (url) => {
          if (!cancelled) setUrls((current) => ({ ...current, [id]: url }))
        },
        (error: unknown) => log.warn('reading the address of a file failed', error),
      )
    }
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return urls
}
