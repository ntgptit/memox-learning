import type { SupabaseClient } from '@supabase/supabase-js'

export async function softDeleteExams(client: SupabaseClient, ids: readonly string[]): Promise<number> {
  const { data, error } = await client.rpc('fc_exams_soft_delete_exams', { p_ids: ids })
  if (error) throw error
  return Number(data)
}

export async function restoreExams(client: SupabaseClient, ids: readonly string[]): Promise<number> {
  const { data, error } = await client.rpc('fc_exams_restore_exams', { p_ids: ids })
  if (error) throw error
  return Number(data)
}
