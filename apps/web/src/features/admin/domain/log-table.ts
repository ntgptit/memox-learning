import type { TableSpec, TableState } from '@/shared/lib/table-state'

import { CLIENT_LOG_PERIODS, DEFAULT_CLIENT_LOG_SCOPE, type ClientLogLevelFilter, type ClientLogPeriod, type ClientLogScope } from './client-log-filter'
import { hourWindow, isHourStart, type LogsTimeWindow } from './logs-histogram'

const NON_DEFAULT_LEVELS = ['every', 'error'] as const
const NON_DEFAULT_PERIODS: readonly ClientLogPeriod[] = CLIENT_LOG_PERIODS.filter((period) => period !== DEFAULT_CLIENT_LOG_SCOPE.period)

const level = { id: 'level', accepts: (value: string) => (NON_DEFAULT_LEVELS as readonly string[]).includes(value) }
const period = { id: 'period', accepts: (value: string) => (NON_DEFAULT_PERIODS as readonly string[]).includes(value) }
const hour = { id: 'hour', accepts: isHourStart }

export const LOG_LEVEL_FILTER_VALUES = NON_DEFAULT_LEVELS
export const LOG_PERIOD_FILTER_VALUES = NON_DEFAULT_PERIODS

export const LOG_ACCOUNTS_TABLE: TableSpec = {
  filters: [level, period],
  sortKeys: ['last', 'email', 'entries'],
  defaultSort: { key: 'last', dir: 'desc' },
}

export const LOG_ENTRIES_TABLE: TableSpec = {
  filters: [{ id: 'owner' }, level, period, { id: 'device' }, { id: 'version' }, hour],
  sortKeys: ['received'],
  defaultSort: { key: 'received', dir: 'desc' },
}

export function logScopeOf(state: Pick<TableState, 'filters'>): ClientLogScope {
  const level = state.filters.level
  return {
    level: level === undefined ? DEFAULT_CLIENT_LOG_SCOPE.level : ((level === 'every' ? 'all' : level) as ClientLogLevelFilter),
    period: (state.filters.period as ClientLogPeriod | undefined) ?? DEFAULT_CLIENT_LOG_SCOPE.period,
  }
}

export function logHourOf(state: Pick<TableState, 'filters'>): LogsTimeWindow | null {
  const value = state.filters.hour
  return value === undefined ? null : hourWindow(value)
}
