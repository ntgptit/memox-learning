import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { createLogger } from '@/shared/logging/logger'

import { readMediaUrls, readTrialMediaUrls } from '../data/exam-attempts'
import { resolveCachedMediaUrls, type CachedMediaUrls } from '../data/exam-media-cache'
import { mediaIds, type ExamGroup } from '../domain/exam-model'

const log = createLogger('exam-media')

const NONE: Readonly<Record<string, string>> = {}

export type MediaReadStatus = 'loading' | 'ready' | 'failed'

export interface MediaRead {
  urls: Readonly<Record<string, string>>
  status: MediaReadStatus
  retry: () => void
}

type Settled = { key: string; round: number; urls: Readonly<Record<string, string>>; failed: boolean }

const NOTHING_CACHED = (ids: readonly string[]): CachedMediaUrls => ({ urls: {}, missing: [...ids], revoke: () => undefined })

export function useMediaRead(groups: readonly ExamGroup[] | null, { trial = false }: { trial?: boolean } = {}): MediaRead {
  const ids = useMemo(() => (groups === null ? [] : mediaIds(groups)), [groups])
  const key = ids.join(',')
  const online = useOnlineStatus()
  const onlineRef = useRef(online)
  const [round, setRound] = useState(0)
  const [settled, setSettled] = useState<Settled | null>(null)

  useEffect(() => {
    onlineRef.current = online
  }, [online])

  useEffect(() => {
    if (key === '') return
    const wanted = key.split(',')
    const request = new AbortController()
    const held: { cached: CachedMediaUrls | null } = { cached: null }
    const settle = (urls: Readonly<Record<string, string>>, failed: boolean) => {
      if (!request.signal.aborted) setSettled({ key, round, urls, failed })
    }
    const run = async () => {
      const local = trial ? NOTHING_CACHED(wanted) : await resolveCachedMediaUrls(wanted).catch(() => NOTHING_CACHED(wanted))
      if (request.signal.aborted) {
        local.revoke()
        return
      }
      held.cached = local
      if (local.missing.length === 0) return settle(local.urls, false)
      const client = getSupabaseClient()
      if (client === null) return
      if (!onlineRef.current && Object.keys(local.urls).length > 0) return settle(local.urls, true)
      const readUrls = trial ? readTrialMediaUrls : readMediaUrls
      try {
        const network = await readUrls(client, local.missing)
        settle({ ...network, ...local.urls }, false)
      } catch (error) {
        log.warn('reading the media addresses failed', error)
        settle(Object.keys(local.urls).length > 0 ? local.urls : NONE, true)
      }
    }
    void run()
    return () => {
      request.abort()
      held.cached?.revoke()
    }
  }, [key, trial, round])

  const retry = useCallback(() => setRound((value) => value + 1), [])
  if (key === '') return { urls: NONE, status: 'ready', retry }
  const current = settled !== null && settled.key === key && settled.round === round ? settled : null
  if (current === null) return { urls: NONE, status: 'loading', retry }
  return { urls: current.urls, status: current.failed ? 'failed' : 'ready', retry }
}

export function useMediaUrls(groups: readonly ExamGroup[] | null, options: { trial?: boolean } = {}): Readonly<Record<string, string>> {
  return useMediaRead(groups, options).urls
}
