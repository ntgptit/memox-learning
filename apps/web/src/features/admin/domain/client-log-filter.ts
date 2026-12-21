export type ClientLogLevelFilter = 'all' | 'problems' | 'error'
export type ClientLogPeriod = '1h' | '24h' | '7d' | '30d'
export type ClientLogLevel = 'info' | 'warn' | 'error'

export interface ClientLogScope {
  level: ClientLogLevelFilter
  period: ClientLogPeriod
}

export interface ClientLogAccountFilter extends ClientLogScope {
  search: string
}

export interface ClientLogFilter extends ClientLogScope {
  ownerId: string
  device: string | null
  appVersion: string | null
}

export const CLIENT_LOG_LEVELS: readonly ClientLogLevelFilter[] = ['problems', 'all', 'error']
export const CLIENT_LOG_PERIODS: readonly ClientLogPeriod[] = ['1h', '24h', '7d', '30d']
export const DEFAULT_CLIENT_LOG_SCOPE: ClientLogScope = { level: 'problems', period: '24h' }

const PERIOD_MS: Record<ClientLogPeriod, number> = {
  '1h': 3_600_000,
  '24h': 86_400_000,
  '7d': 7 * 86_400_000,
  '30d': 30 * 86_400_000,
}

const LEVELS: Record<ClientLogLevelFilter, readonly ClientLogLevel[] | null> = {
  all: null,
  problems: ['warn', 'error'],
  error: ['error'],
}

export function periodStart(period: ClientLogPeriod, now: Date): string {
  return new Date(now.getTime() - PERIOD_MS[period]).toISOString()
}

export function levelsOf(level: ClientLogLevelFilter): readonly ClientLogLevel[] | null {
  return LEVELS[level]
}

export type DeviceKind = Readonly<{ os: string | null; installedApp: boolean; browser: string | null }>

export function deviceKindOf(key: string): DeviceKind {
  const separator = key.indexOf('|')
  const os = separator < 0 ? key : key.slice(0, separator)
  const mode = separator < 0 ? '' : key.slice(separator + 1)
  return {
    os: os === '' ? null : os,
    installedApp: mode === 'app',
    browser: mode === '' || mode === 'app' ? null : mode,
  }
}
