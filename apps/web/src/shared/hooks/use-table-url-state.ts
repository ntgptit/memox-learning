import { useNavigate, useSearch } from '@tanstack/react-router'
import { useCallback, useMemo } from 'react'

import { parseTableState, tableStateToSearch, type TableSpec, type TableState } from '@/shared/lib/table-state'

export function useTableUrlState(spec: TableSpec): { state: TableState; setState: (next: TableState) => void } {
  const raw = useSearch({ strict: false }) as Record<string, unknown>
  const navigate = useNavigate()
  const rawKey = JSON.stringify(raw)
  const state = useMemo(() => parseTableState(JSON.parse(rawKey) as Record<string, unknown>, spec), [rawKey, spec])
  const setState = useCallback(
    (next: TableState) => {
      void navigate({ search: tableStateToSearch(next, spec) as never, replace: true, resetScroll: false })
    },
    [navigate, spec],
  )
  return { state, setState }
}
