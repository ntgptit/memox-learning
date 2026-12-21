import type { TableSpec, TableState } from '@/shared/lib/table-state'

import { CLIENT_LOG_PERIODS, periodStart, type ClientLogLevel, type ClientLogPeriod } from './client-log-filter'

export type LogIssueEnv = 'production' | 'preview' | 'local'
export type LogIssueSource = 'people' | 'automated' | 'all'
export type LogIssueStatus = 'open' | 'acknowledged' | 'resolved' | 'ignored'

export const LOG_ISSUE_ENVS: readonly LogIssueEnv[] = ['production', 'preview', 'local']
export const LOG_ISSUE_STATUSES: readonly LogIssueStatus[] = ['open', 'acknowledged', 'resolved', 'ignored']
export const DEFAULT_LOG_ISSUE_PERIOD: ClientLogPeriod = '7d'
export const LOG_ISSUE_PERIOD_FILTER_VALUES: readonly ClientLogPeriod[] = CLIENT_LOG_PERIODS.filter((period) => period !== DEFAULT_LOG_ISSUE_PERIOD)
export const LOG_ISSUE_SOURCE_FILTER_VALUES: readonly LogIssueSource[] = ['automated', 'all']

const PROBLEM_LEVELS: readonly ClientLogLevel[] = ['warn', 'error']

export const LOG_ISSUES_TABLE: TableSpec = {
  filters: [
    { id: 'period', accepts: (value) => (LOG_ISSUE_PERIOD_FILTER_VALUES as readonly string[]).includes(value) },
    { id: 'env', accepts: (value) => (LOG_ISSUE_ENVS as readonly string[]).includes(value) },
    { id: 'source', accepts: (value) => (LOG_ISSUE_SOURCE_FILTER_VALUES as readonly string[]).includes(value) },
  ],
  sortKeys: ['rank'],
  defaultSort: { key: 'rank', dir: 'desc' },
}

export interface LogIssueFilter {
  from: string
  envs: readonly LogIssueEnv[] | null
  automated: boolean | null
  levels: readonly ClientLogLevel[]
}

const AUTOMATED_OF: Readonly<Record<LogIssueSource, boolean | null>> = { people: false, automated: true, all: null }

export function logIssueFilterOf(state: Pick<TableState, 'filters'>, now: Date): LogIssueFilter {
  const period = (state.filters.period as ClientLogPeriod | undefined) ?? DEFAULT_LOG_ISSUE_PERIOD
  const env = state.filters.env as LogIssueEnv | undefined
  const source = (state.filters.source as LogIssueSource | undefined) ?? 'people'
  return {
    from: periodStart(period, now),
    envs: env === undefined ? null : [env],
    automated: AUTOMATED_OF[source],
    levels: PROBLEM_LEVELS,
  }
}
