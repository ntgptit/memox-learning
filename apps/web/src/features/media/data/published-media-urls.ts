import type { SupabaseClient } from '@supabase/supabase-js'

export const PUBLISHED_MEDIA_READ_LIMIT = 200

async function readBatch(client: SupabaseClient, ids: readonly string[]): Promise<Record<string, string>> {
  const { data, error } = (await client.functions.invoke('media', { body: { action: 'read-urls', ids } })) as { data: unknown; error: unknown }
  if (error !== null && error !== undefined) throw error instanceof Error ? error : new Error('reading the media addresses failed')
  const urls = (data as { urls?: unknown } | null)?.urls
  if (typeof urls !== 'object' || urls === null) return {}
  return Object.fromEntries(Object.entries(urls).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
}

export async function readPublishedMediaUrls(client: SupabaseClient, ids: readonly string[]): Promise<Record<string, string>> {
  const unique = [...new Set(ids.filter((id) => id.length > 0))]
  const merged: Record<string, string> = {}
  for (let start = 0; start < unique.length; start += PUBLISHED_MEDIA_READ_LIMIT) {
    Object.assign(merged, await readBatch(client, unique.slice(start, start + PUBLISHED_MEDIA_READ_LIMIT)))
  }
  return merged
}
