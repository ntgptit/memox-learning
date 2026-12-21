import { useEffect, useState } from 'react'

import type { Logger } from '@/shared/logging/logger'
import type { TablePage, TableState } from '@/shared/lib/table-state'

export type TablePageState<T> =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; rows: readonly T[]; total: number; refreshing: boolean }

type Settled<T> = { key: string; outcome: 'ready'; rows: readonly T[]; total: number } | { key: string; outcome: 'error' }

export function useTablePage<T>(read: (state: TableState) => Promise<TablePage<T>>, state: TableState, reloadKey: number | string, log: Logger): TablePageState<T> {
  const key = `${reloadKey}|${JSON.stringify(state)}`
  const [settled, setSettled] = useState<Settled<T> | null>(null)

  useEffect(() => {
    let cancelled = false
    read(state).then(
      (page) => {
        if (!cancelled) setSettled({ key, outcome: 'ready', rows: page.rows, total: page.total })
      },
      (error: unknown) => {
        log.warn('reading a page of the table failed', error)
        if (!cancelled) setSettled({ key, outcome: 'error' })
      },
    )
    return () => {
      cancelled = true
    }
  }, [read, state, key, log])

  if (settled === null) return { status: 'loading' }
  if (settled.outcome === 'error') return settled.key === key ? { status: 'error' } : { status: 'loading' }
  return { status: 'ready', rows: settled.rows, total: settled.total, refreshing: settled.key !== key }
}
