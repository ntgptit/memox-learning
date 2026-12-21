import { useCallback, useEffect, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { createLogger } from '@/shared/logging/logger'
import { prepareAvatar, type AvatarRefusal } from '@/shared/lib/avatar-image'

import { readAvatarUrl, readMyAvatarId, removeMyAvatar, replaceMyAvatar } from '../data/avatar-rpc'

const log = createLogger('my-avatar')

export type AvatarProblem = AvatarRefusal | 'failed'

export interface MyAvatar {
  url: string | null
  busy: boolean
  problem: AvatarProblem | null
  choose: (file: File) => Promise<void>
  remove: () => Promise<void>
}

async function readUrl(): Promise<string | null> {
  const client = getSupabaseClient()
  if (client === null) return null
  const id = await readMyAvatarId(client)
  return id === null ? null : readAvatarUrl(client, id)
}

export function useMyAvatar(enabled: boolean): MyAvatar {
  const [url, setUrl] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<AvatarProblem | null>(null)

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    readUrl().then(
      (value) => !cancelled && setUrl(value),
      (error: unknown) => log.warn('reading the profile picture failed', error),
    )
    return () => {
      cancelled = true
    }
  }, [enabled])

  const choose = useCallback(async (file: File) => {
    const client = getSupabaseClient()
    if (client === null) return setProblem('failed')
    setBusy(true)
    setProblem(null)
    try {
      const prepared = await prepareAvatar(file)
      if ('refusal' in prepared) return setProblem(prepared.refusal)
      await replaceMyAvatar(client, prepared.file)
      setUrl(await readUrl())
    } catch (error) {
      log.warn('replacing the profile picture failed', error)
      setProblem('failed')
    } finally {
      setBusy(false)
    }
  }, [])

  const remove = useCallback(async () => {
    const client = getSupabaseClient()
    if (client === null) return setProblem('failed')
    setBusy(true)
    setProblem(null)
    try {
      await removeMyAvatar(client)
      setUrl(null)
    } catch (error) {
      log.warn('removing the profile picture failed', error)
      setProblem('failed')
    } finally {
      setBusy(false)
    }
  }, [])

  return { url, busy, problem, choose, remove }
}
