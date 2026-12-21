import { useMemo } from 'react'

import { useOnlineStatus } from '@/shared/hooks/use-online-status'

import { dashboardKpis } from '../domain/dashboard-metrics'
import { dashboardTriage } from '../domain/dashboard-queue'
import { useDashboardStats } from '../hooks/use-dashboard-stats'
import { DashboardView } from '../ui/dashboard-view'

export function DashboardScreen() {
  const online = useOnlineStatus()
  const { state, reload } = useDashboardStats()
  const stats = state.status === 'ready' ? state.stats : null
  const triage = useMemo(() => (stats === null ? [] : dashboardTriage(stats)), [stats])
  const kpis = useMemo(() => (stats === null ? [] : dashboardKpis(stats)), [stats])
  const status = state.status === 'error' ? (online ? 'error' : 'offline') : state.status
  return <DashboardView status={status} stats={stats} triage={triage} kpis={kpis} onRefresh={reload} />
}
