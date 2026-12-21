import { useCallback, useEffect, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { createLogger } from '@/shared/logging/logger'
import type { ProfileDraft } from '@/shared/lib/learning-goal'

import { readMyProfile, saveMyProfile, type MyProfile } from '../data/profile-rpc'

const log = createLogger('my-profile')

export type MyProfileState = MyProfile | 'unavailable' | null

export function useMyProfile(enabled: boolean): { profile: MyProfileState; save: (draft: ProfileDraft) => Promise<boolean> } {
  const [read, setRead] = useState<MyProfileState>(null)
  const noBackend = getSupabaseClient() === null
  const profile: MyProfileState = enabled && noBackend ? 'unavailable' : read

  useEffect(() => {
    const client = getSupabaseClient()
    if (!enabled || client === null) return
    let cancelled = false
    readMyProfile(client).then(
      (value) => !cancelled && setRead(value),
      (error: unknown) => {
        log.warn('reading the profile failed', error)
        if (!cancelled) setRead('unavailable')
      },
    )
    return () => {
      cancelled = true
    }
  }, [enabled])

  const save = useCallback(async (draft: ProfileDraft) => {
    const client = getSupabaseClient()
    if (client === null) return false
    try {
      setRead(await saveMyProfile(client, draft))
      return true
    } catch (error) {
      log.warn('saving the profile failed', error)
      return false
    }
  }, [])

  return { profile, save }
}
