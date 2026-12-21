import { getSupabaseClient } from '@/infrastructure/supabase/client'

import { readMediaUrl } from '../data/media-admin'

export type MediaUrlReader = (mediaId: string) => Promise<string> | null

const URL_KEPT_MS = 3 * 60 * 1000
const kept = new Map<string, { url: Promise<string>; at: number }>()

const readKept: MediaUrlReader = (mediaId) => {
  const client = getSupabaseClient()
  if (client === null) return null
  const known = kept.get(mediaId)
  if (known !== undefined && Date.now() - known.at < URL_KEPT_MS) return known.url
  const url = readMediaUrl(client, mediaId)
  kept.set(mediaId, { url, at: Date.now() })
  url.catch(() => kept.delete(mediaId))
  return url
}

export function useMediaUrlReader(): MediaUrlReader {
  return readKept
}
