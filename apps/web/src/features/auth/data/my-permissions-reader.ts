import type { SupabaseClient } from '@supabase/supabase-js'

export async function readMyPermissions(client: SupabaseClient): Promise<readonly string[]> {
  const { data, error } = await client.rpc('fc_accounts_list_my_permissions')
  if (error) throw error
  if (!Array.isArray(data)) return []
  return data.filter((code): code is string => typeof code === 'string')
}
