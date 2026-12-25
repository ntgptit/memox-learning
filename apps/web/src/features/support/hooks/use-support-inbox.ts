import { useCallback, useEffect, useRef, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { createLogger } from '@/shared/logging/logger'

import type { LiveStatus } from '../data/support-admin-live'
import { listConversations } from '../data/support-admin-rpc'
import { statusOfFilter, type InboxFilter, type InboxRow } from '../domain/support-admin'
import type { LiveSignal } from './use-support-live'

const log = createLogger('support-inbox')

export const INBOX_PAGE = 30
export const POLL_MS = 30_000
const SEARCH_DELAY_MS = 300

export interface SupportInbox {
  status: 'loading' | 'ready' | 'error'
  rows: readonly InboxRow[]
  hasMore: boolean
  loadMore: () => void
  reload: () => void
}

export function useSupportInbox(input: { filter: InboxFilter; query: string; online: boolean; live: LiveStatus; signal: LiveSignal | null }): SupportInbox {
  const { filter, query, online, live, signal } = input
  const [rows, setRows] = useState<readonly InboxRow[]>([])
  const [status, setStatus] = useState<SupportInbox['status']>('loading')
  const [hasMore, setHasMore] = useState(false)
  const [version, setVersion] = useState(0)
  const [typed, setTyped] = useState(query)
  const latest = useRef(0)

  const scopeKey = `${filter}:${typed}`
  const [loadedScope, setLoadedScope] = useState(scopeKey)
  if (loadedScope !== scopeKey) {
    setLoadedScope(scopeKey)
    setRows([])
    setHasMore(false)
    setStatus('loading')
  }

  useEffect(() => {
    const timer = setTimeout(() => setTyped(query), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [query])

  useEffect(() => {
    if (live === 'connected') return
    const timer = setInterval(() => setVersion((current) => current + 1), POLL_MS)
    return () => clearInterval(timer)
  }, [live])

  const signalN = signal?.n ?? 0
  useEffect(() => {
    const client = getSupabaseClient()
    if (!online || client === null) return
    latest.current += 1
    const run = latest.current
    listConversations(client, { status: statusOfFilter(filter), query: typed, before: null, limit: INBOX_PAGE }).then(
      (page) => {
        if (run !== latest.current) return
        setRows(page)
        setHasMore(page.length === INBOX_PAGE)
        setStatus('ready')
      },
      (error: unknown) => {
        if (run !== latest.current) return
        log.warn('reading the support inbox failed', error)
        setStatus('error')
      },
    )
  }, [filter, typed, online, signalN, version])

  const loadMore = useCallback(() => {
    const client = getSupabaseClient()
    const last = rows.at(-1)
    if (client === null || last === undefined) return
    const run = latest.current
    listConversations(client, { status: statusOfFilter(filter), query: typed, before: last.lastMessageAt, limit: INBOX_PAGE }).then(
      (page) => {
        if (run !== latest.current) return
        setRows((current) => [...current, ...page.filter((row) => !current.some((known) => known.id === row.id))])
        setHasMore(page.length === INBOX_PAGE)
      },
      (error: unknown) => log.warn('reading more of the support inbox failed', error),
    )
  }, [filter, rows, typed])

  const reload = useCallback(() => setVersion((current) => current + 1), [])
  return { status, rows, hasMore, loadMore, reload }
}
