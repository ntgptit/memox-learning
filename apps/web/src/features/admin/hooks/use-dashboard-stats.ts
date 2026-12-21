import { useMemo } from 'react'

import { readDashboardStats, type DashboardStats } from '../data/dashboard-reader'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'

export type DashboardState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; stats: DashboardStats }

export function useDashboardStats(): { state: DashboardState; reload: () => void } {
  const { state: raw, reload } = useServerRead(readDashboardStats, 'the dashboard')
  const state = useMemo<DashboardState>(() => (raw.status === 'ready' ? { status: 'ready', stats: raw.value } : raw), [raw])
  return { state, reload }
}
