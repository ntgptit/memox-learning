import { useEffect, useState } from 'react'

import { useAuth } from '@/features/auth'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { followRequest } from '@/shared/lib/follow-request'
import { createSharedRequest } from '@/shared/lib/shared-request'
import { createLogger } from '@/shared/logging/logger'

import { canTeach, listMyCapabilities } from '../data/class-rpc'

const log = createLogger('teaching-access')

const ACCESS_SLOW_MS = 3000
const ACCESS_KEEP_MS = 30_000
const sharedAccess = createSharedRequest<boolean>(ACCESS_KEEP_MS)
const hintKey = (userId: string) => `studybloom.canTeach.${userId}`

export type TeachingAccess = { status: 'loading' } | { status: 'ready'; canTeach: boolean; fresh: boolean }

function readHint(userId: string): boolean | null {
  try {
    const value = localStorage.getItem(hintKey(userId))
    return value === null ? null : value === 'true'
  } catch {
    return null
  }
}

function writeHint(userId: string, value: boolean): void {
  try {
    localStorage.setItem(hintKey(userId), String(value))
  } catch {
  }
}

export function useTeachingAccess(): TeachingAccess {
  const { state } = useAuth()
  const client = getSupabaseClient()
  const userId = state.status === 'signedIn' ? state.session.user.id : null
  const [fetched, setFetched] = useState<{ userId: string; canTeach: boolean } | null>(null)

  useEffect(() => {
    if (userId === null || client === null) return
    const remembered = () => setFetched({ userId, canTeach: readHint(userId) ?? false })
    const request = sharedAccess(client, userId, () =>
      listMyCapabilities(client).then((capabilities) => {
        const allowed = canTeach(capabilities)
        writeHint(userId, allowed)
        return allowed
      }),
    )
    return followRequest(request, ACCESS_SLOW_MS, {
      onAnswer: (allowed) => setFetched({ userId, canTeach: allowed }),
      onFailure: (error) => {
        log.warn('reading the capabilities failed', error)
        remembered()
      },
      onSlow: remembered,
    })
  }, [client, userId])

  if (state.status === 'loading') return { status: 'loading' }
  if (userId === null || client === null) return { status: 'ready', canTeach: false, fresh: true }
  if (fetched?.userId === userId) return { status: 'ready', canTeach: fetched.canTeach, fresh: true }
  const hint = readHint(userId)
  if (hint !== null) return { status: 'ready', canTeach: hint, fresh: false }
  return { status: 'loading' }
}
