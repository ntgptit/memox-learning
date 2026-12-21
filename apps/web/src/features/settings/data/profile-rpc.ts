import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

import type { ProfileDraft } from '@/shared/lib/learning-goal'
import { profileInput } from '@/shared/lib/learning-goal'

export interface MyProfile {
  displayName: string | null
  nativeLanguageId: number | null
  learningGoal: string | null
}

const profileSchema = z
  .object({ display_name: z.string(), native_language_id: z.number().nullable().optional(), learning_goal: z.string().nullable().optional() })
  .nullable()

const toProfile = (record: NonNullable<z.infer<typeof profileSchema>>): MyProfile => ({
  displayName: record.display_name,
  nativeLanguageId: record.native_language_id ?? null,
  learningGoal: record.learning_goal ?? null,
})

export const EMPTY_PROFILE: MyProfile = { displayName: null, nativeLanguageId: null, learningGoal: null }

export async function readMyProfile(client: SupabaseClient): Promise<MyProfile> {
  const { data, error } = await client.rpc('fc_accounts_get_my_profile')
  if (error) throw error
  const record = profileSchema.parse(data)
  return record === null ? EMPTY_PROFILE : toProfile(record)
}

export async function saveMyProfile(client: SupabaseClient, draft: ProfileDraft): Promise<MyProfile> {
  const input = profileInput(draft)
  const { data, error } = await client.rpc('fc_accounts_save_my_profile', { p_display_name: input.displayName, p_native_language_id: input.nativeLanguageId, p_learning_goal: input.learningGoal })
  if (error) throw error
  const record = profileSchema.parse(data)
  if (record === null) throw new Error('the server returned no profile')
  return toProfile(record)
}
