import type { SupabaseClient } from '@supabase/supabase-js'

export async function claimExamDevice(client: SupabaseClient, deviceId: string, attemptId: string): Promise<boolean> {
  const { data, error } = await client.rpc('fc_exams_claim_device_lease', { p_device_id: deviceId, p_attempt_id: attemptId })
  if (error !== null) throw new Error(error.message)
  return data !== false
}

export async function releaseExamDevice(client: SupabaseClient, deviceId: string, attemptId: string): Promise<void> {
  const { error } = await client.rpc('fc_exams_release_device_lease', { p_device_id: deviceId, p_attempt_id: attemptId })
  if (error !== null) throw new Error(error.message)
}
