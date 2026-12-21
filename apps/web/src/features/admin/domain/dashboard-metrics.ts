export type DeltaDirection = 'up' | 'down' | 'flat'

export interface PercentDelta {
  percent: number | null
  direction: DeltaDirection
}

export function percentDelta(current: number, previous: number): PercentDelta {
  const now = Number.isFinite(current) ? current : 0
  const before = Number.isFinite(previous) ? previous : 0
  const direction: DeltaDirection = now > before ? 'up' : now < before ? 'down' : 'flat'
  if (before <= 0) return { percent: now === before ? 0 : null, direction }
  return { percent: Math.round(((now - before) / before) * 100), direction }
}

export type DashboardKpiId = 'learnersActive' | 'accountsNew' | 'sessions' | 'examAttempts' | 'ebookReads'

export interface DashboardKpi {
  id: DashboardKpiId
  value: number
  previous: number | null
  delta: PercentDelta | null
}

export interface DashboardKpiInput {
  learnersActive7d: number
  learnersActivePrev7d: number | null
  accountsNew7d: number
  accountsNewPrev7d: number | null
  sessions7d: number
  sessionsPrev7d: number | null
  examAttempts7d: number
  examAttemptsPrev7d: number | null
  ebookReads7d: number
}

export const KPIS_WITHOUT_WEEK_CHANGE: ReadonlySet<DashboardKpiId> = new Set<DashboardKpiId>(['ebookReads'])

function kpi(id: DashboardKpiId, value: number, previous: number | null): DashboardKpi {
  if (previous === null || KPIS_WITHOUT_WEEK_CHANGE.has(id)) return { id, value, previous: null, delta: null }
  return { id, value, previous, delta: percentDelta(value, previous) }
}

export function dashboardKpis(input: DashboardKpiInput): DashboardKpi[] {
  return [
    kpi('learnersActive', input.learnersActive7d, input.learnersActivePrev7d),
    kpi('accountsNew', input.accountsNew7d, input.accountsNewPrev7d),
    kpi('sessions', input.sessions7d, input.sessionsPrev7d),
    kpi('examAttempts', input.examAttempts7d, input.examAttemptsPrev7d),
    kpi('ebookReads', input.ebookReads7d, null),
  ]
}
