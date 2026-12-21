import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { readMyProfile, saveMyProfile } from './profile-rpc'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient

describe('readMyProfile', () => {
  it('reads the profile, and an empty one before the first save', async () => {
    const client = clientReturning({ data: { display_name: 'Lan', native_language_id: 2, learning_goal: 'exam' }, error: null })
    await expect(readMyProfile(client)).resolves.toEqual({ displayName: 'Lan', nativeLanguageId: 2, learningGoal: 'exam' })
    expect(client.rpc).toHaveBeenCalledWith('fc_accounts_get_my_profile')
    await expect(readMyProfile(clientReturning({ data: null, error: null }))).resolves.toEqual({ displayName: null, nativeLanguageId: null, learningGoal: null })
  })

  it('reads a reply from before the two new fields existed', async () => {
    await expect(readMyProfile(clientReturning({ data: { display_name: 'Lan' }, error: null }))).resolves.toMatchObject({ displayName: 'Lan', nativeLanguageId: null })
  })

  it('throws what the server refused', async () => {
    await expect(readMyProfile(clientReturning({ data: null, error: new Error('down') }))).rejects.toThrow('down')
  })
})

describe('saveMyProfile', () => {
  it('sends the trimmed name, the numeric language and null for an empty goal', async () => {
    const client = clientReturning({ data: { display_name: 'Lan', native_language_id: 2, learning_goal: null }, error: null })
    const saved = await saveMyProfile(client, { displayName: ' Lan ', nativeLanguageId: '2', learningGoal: '' })
    expect(client.rpc).toHaveBeenCalledWith('fc_accounts_save_my_profile', { p_display_name: 'Lan', p_native_language_id: 2, p_learning_goal: null })
    expect(saved).toEqual({ displayName: 'Lan', nativeLanguageId: 2, learningGoal: null })
  })
})
