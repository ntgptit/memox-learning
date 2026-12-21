import type { SupabaseClient } from '@supabase/supabase-js'

export const PUBLIC_FLAGS = ['feature.private_exam_publish'] as const
export type PublicFlag = (typeof PUBLIC_FLAGS)[number]

export type PublicFlags = Readonly<Record<PublicFlag, boolean>>

export const FLAGS_OFF: PublicFlags = Object.fromEntries(PUBLIC_FLAGS.map((flag) => [flag, false])) as Record<PublicFlag, boolean>

export function flagsFrom(settings: unknown): PublicFlags {
  if (typeof settings !== 'object' || settings === null || Array.isArray(settings)) return FLAGS_OFF
  const values = settings as Record<string, unknown>
  return Object.fromEntries(PUBLIC_FLAGS.map((flag) => [flag, values[flag] === true])) as Record<PublicFlag, boolean>
}

export async function readPublicFlags(client: SupabaseClient): Promise<PublicFlags> {
  const { data, error } = await client.rpc('fc_admin_get_public_settings')
  if (error) throw error
  return flagsFrom(data)
}
