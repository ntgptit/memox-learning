import { useEffect, useState } from 'react'

import { useAuth } from '@/features/auth'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { followRequest } from '@/shared/lib/follow-request'
import { createLogger } from '@/shared/logging/logger'

import { flagsFrom, readPublicFlags, type PublicFlag, type PublicFlags } from '../data/public-settings'

const log = createLogger('public-flags')

const FLAGS_SLOW_MS = 3000
const hintKey = (userId: string) => `studybloom.publicFlags.${userId}`

function readHint(userId: string): PublicFlags | null {
  try {
    const raw = localStorage.getItem(hintKey(userId))
    return raw === null ? null : flagsFrom(JSON.parse(raw))
  } catch {
    return null
  }
}

function writeHint(userId: string, flags: PublicFlags): void {
  try {
    localStorage.setItem(hintKey(userId), JSON.stringify(flags))
  } catch {
  }
}

export function usePublicFlag(flag: PublicFlag): boolean {
  const { state } = useAuth()
  const client = getSupabaseClient()
  const userId = state.status === 'signedIn' ? state.session.user.id : null
  const [fetched, setFetched] = useState<{ userId: string; flags: PublicFlags } | null>(null)

  useEffect(() => {
    if (userId === null || client === null) return
    const request = readPublicFlags(client).then((flags) => {
      writeHint(userId, flags)
      return flags
    })
    return followRequest(request, FLAGS_SLOW_MS, {
      onAnswer: (flags) => setFetched({ userId, flags }),
      onFailure: (error) => log.warn('reading the public settings failed', error),
      onSlow: () => undefined,
    })
  }, [client, userId])

  if (userId === null) return false
  if (fetched?.userId === userId) return fetched.flags[flag]
  return readHint(userId)?.[flag] ?? false
}
