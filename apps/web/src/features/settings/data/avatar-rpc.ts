import type { SupabaseClient } from '@supabase/supabase-js'

import { readMediaUrl, uploadMedia } from '@/features/media'

export async function readMyAvatarId(client: SupabaseClient): Promise<string | null> {
  const { data, error } = await client.rpc('fc_accounts_get_my_avatar')
  if (error) throw error
  return typeof data === 'string' ? data : null
}

export const readAvatarUrl = readMediaUrl

export async function replaceMyAvatar(client: SupabaseClient, file: File): Promise<string> {
  const assetId = await uploadMedia(client, file, 'avatar.webp', { space: 'avatar' })
  const { data, error } = await client.rpc('fc_accounts_set_my_avatar', { p_asset: assetId })
  if (error) throw error
  return typeof data === 'string' ? data : assetId
}

export async function removeMyAvatar(client: SupabaseClient): Promise<void> {
  const { error } = await client.rpc('fc_accounts_remove_my_avatar')
  if (error) throw error
}
