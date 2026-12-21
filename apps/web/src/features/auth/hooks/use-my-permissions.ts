import { useEffect, useState } from 'react'

import { useAuth } from './auth-context'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { followRequest } from '@/shared/lib/follow-request'
import { createSharedRequest } from '@/shared/lib/shared-request'
import { createLogger } from '@/shared/logging/logger'
import { markStartup } from '@/shared/logging/startup-marks'

import { readMyPermissions } from '../data/my-permissions-reader'
import type { PermissionCode } from '../domain/permission-codes'

const log = createLogger('admin-permissions')

const PERMISSIONS_SLOW_MS = 3000
const PERMISSIONS_KEEP_MS = 30_000
const sharedPermissions = createSharedRequest<readonly string[]>(PERMISSIONS_KEEP_MS)
const hintKey = (userId: string) => `studybloom.permissions.${userId}`

export type MyPermissionsState = { status: 'loading' } | { status: 'ready'; permissions: readonly string[]; fresh: boolean }

function readHint(userId: string): readonly string[] | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(hintKey(userId)) ?? 'null')
    if (!Array.isArray(parsed)) return null
    return parsed.filter((code): code is string => typeof code === 'string')
  } catch {
    return null
  }
}

function writeHint(userId: string, permissions: readonly string[]): void {
  try {
    localStorage.setItem(hintKey(userId), JSON.stringify(permissions))
  } catch {
  }
}

export function useMyPermissions(): MyPermissionsState {
  const { state } = useAuth()
  const client = getSupabaseClient()
  const userId = state.status === 'signedIn' ? state.session.user.id : null
  const [fetched, setFetched] = useState<{ userId: string; permissions: readonly string[] } | null>(null)

  useEffect(() => {
    if (userId === null || client === null) return
    const remembered = () => setFetched({ userId, permissions: readHint(userId) ?? [] })
    const request = sharedPermissions(client, userId, () =>
      readMyPermissions(client).then((permissions) => {
        writeHint(userId, permissions)
        return permissions
      }),
    )
    return followRequest(request, PERMISSIONS_SLOW_MS, {
      onAnswer: (permissions) => {
        markStartup('permissions-answered')
        setFetched({ userId, permissions })
      },
      onFailure: (error) => {
        log.warn('reading the permissions failed', error)
        remembered()
      },
      onSlow: remembered,
    })
  }, [client, userId])

  if (state.status === 'loading') return { status: 'loading' }
  if (userId === null || client === null) return { status: 'ready', permissions: [], fresh: true }
  if (fetched?.userId === userId) return { status: 'ready', permissions: fetched.permissions, fresh: true }
  const hint = readHint(userId)
  if (hint !== null) return { status: 'ready', permissions: hint, fresh: false }
  return { status: 'loading' }
}

export function usePermission(permission: PermissionCode): boolean {
  const mine = useMyPermissions()
  return mine.status === 'ready' && mine.permissions.includes(permission)
}
