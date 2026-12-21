import { useCallback, useEffect, useState } from 'react'

import type { Logger } from '@/shared/logging/logger'

export type PagedListState<T> =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; rows: readonly T[]; hasMore: boolean; loadingMore: boolean }

export interface PagedList<T> {
  state: PagedListState<T>
  loadMore: () => void
  reload: () => void
}

export function usePagedList<T extends { id: string | number }>(
  read: ((offset: number) => Promise<T[]>) | null,
  pageSize: number,
  log: Logger,
): PagedList<T> {
  const [state, setState] = useState<PagedListState<T>>(read === null ? { status: 'error' } : { status: 'loading' })
  const [reloads, setReloads] = useState(0)

  useEffect(() => {
    if (read === null) return
    let cancelled = false
    read(0).then(
      (rows) => {
        if (!cancelled) setState({ status: 'ready', rows, hasMore: rows.length === pageSize, loadingMore: false })
      },
      (error: unknown) => {
        log.warn('reading the list failed', error)
        if (!cancelled) setState({ status: 'error' })
      },
    )
    return () => {
      cancelled = true
    }
  }, [read, pageSize, log, reloads])

  const loadMore = useCallback(() => {
    if (read === null || state.status !== 'ready' || state.loadingMore) return
    const { rows } = state
    setState({ ...state, loadingMore: true })
    read(rows.length).then(
      (next) => {
        const known = new Set(rows.map((row) => row.id))
        const added = next.filter((row) => !known.has(row.id))
        setState({ status: 'ready', rows: [...rows, ...added], hasMore: next.length === pageSize, loadingMore: false })
      },
      (error: unknown) => {
        log.warn('reading more of the list failed', error)
        setState({ status: 'ready', rows, hasMore: true, loadingMore: false })
      },
    )
  }, [read, pageSize, log, state])

  const reload = useCallback(() => {
    setState({ status: 'loading' })
    setReloads((count) => count + 1)
  }, [])

  return { state, loadMore, reload }
}
