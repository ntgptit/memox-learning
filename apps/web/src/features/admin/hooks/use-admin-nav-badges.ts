import { useEffect, useMemo, useRef } from 'react'

import { useServerRead } from '@/infrastructure/supabase/use-server-read'

import { readDashboardStats, type DashboardStats } from '../data/dashboard-reader'
import type { AdminNavBadgeCounts } from '../domain/admin-nav'

export const NAV_BADGES_STALE_MS = 120_000

export interface AdminNavBadges {
  counts: AdminNavBadgeCounts | null
  refresh: () => void
}

export function navBadgeCountsOf(stats: DashboardStats): AdminNavBadgeCounts {
  return {
    supportWaiting: stats.supportWaiting,
    commentsReported: stats.commentsReported,
    examReportsOpen: stats.examReportsOpen,
    deviceErrors24h: stats.deviceErrors24h,
  }
}

export function useAdminNavBadges(enabled: boolean, now: () => number = Date.now): AdminNavBadges {
  const { state, reload } = useServerRead(readDashboardStats, 'the admin menu badges', enabled)
  const readAt = useRef(0)
  const counts = useMemo(() => (enabled && state.status === 'ready' ? navBadgeCountsOf(state.value) : null), [enabled, state])

  useEffect(() => {
    if (state.status === 'ready') readAt.current = now()
  }, [now, state])

  useEffect(() => {
    if (!enabled) return
    const onVisible = () => {
      if (document.visibilityState === 'visible' && now() - readAt.current >= NAV_BADGES_STALE_MS) reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [enabled, now, reload])

  return { counts, refresh: reload }
}
