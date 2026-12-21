import type { SupabaseClient } from '@supabase/supabase-js'

import { readTablePage, type TablePage, type TableState } from '@/shared/lib/table-state'

import { levelsOf, periodStart, type ClientLogLevel, type ClientLogScope } from '../domain/client-log-filter'
import { logHourOf, logScopeOf } from '../domain/log-table'
import { histogramWindow, type HistogramHourCount } from '../domain/logs-histogram'

export interface ClientLogAccount {
  id: string
  email: string
  entries: number
  devices: readonly string[]
  lastReceivedAt: string
}

export interface ClientLogRow {
  id: string
  receivedAt: string
  occurredAt: string
  level: ClientLogLevel
  logger: string
  message: string
  details: string | null
  deviceId: string
  ownerId: string
  sessionId: string
  appVersion: string | null
  context: Record<string, unknown>
  device: string
}

interface ClientLogAccountRecord {
  total?: number | string
  owner_id: string
  email: string
  entries: number | string
  devices: string[] | null
  last_received_at: string
}

interface ClientLogRecord {
  total?: number | string
  id: string
  received_at: string
  occurred_at: string
  level: ClientLogLevel
  logger: string
  message: string
  details: string | null
  device_id: string
  owner_id: string
  session_id: string
  app_version: string | null
  context: Record<string, unknown> | null
  device: string
}

function toAccount(record: ClientLogAccountRecord): ClientLogAccount {
  return {
    id: record.owner_id,
    email: record.email,
    entries: Number(record.entries),
    devices: record.devices ?? [],
    lastReceivedAt: record.last_received_at,
  }
}

function toRow(record: ClientLogRecord): ClientLogRow {
  return {
    id: record.id,
    receivedAt: record.received_at,
    occurredAt: record.occurred_at,
    level: record.level,
    logger: record.logger,
    message: record.message,
    details: record.details,
    deviceId: record.device_id,
    ownerId: record.owner_id,
    sessionId: record.session_id,
    appVersion: record.app_version,
    context: record.context ?? {},
    device: record.device,
  }
}

interface ClientLogHistogramRecord {
  hour_start: string
  errors: number | string
  warnings: number | string
}

export interface ClientLogHistogramFilter {
  ownerId: string | null
  device: string | null
  appVersion: string | null
}

function scopeParameters(scope: ClientLogScope, now: Date) {
  return { p_from: periodStart(scope.period, now), p_levels: levelsOf(scope.level) }
}

function entriesWindowParameters(state: TableState, now: Date) {
  const scope = scopeParameters(logScopeOf(state), now)
  const hour = logHourOf(state)
  return hour === null ? scope : { ...scope, p_from: hour.from, p_to: hour.to }
}

function toHourCount(record: ClientLogHistogramRecord): HistogramHourCount {
  return { hourStart: new Date(record.hour_start).toISOString(), errors: Number(record.errors), warnings: Number(record.warnings) }
}

export function readClientLogAccountsPage(client: SupabaseClient, state: TableState, now: Date): Promise<TablePage<ClientLogAccount>> {
  const fetchRows = async (offset: number, limit: number): Promise<ClientLogAccountRecord[]> => {
    const { data, error } = await client.rpc('fc_admin_list_client_log_accounts', {
      ...scopeParameters(logScopeOf(state), now),
      p_search: state.search === '' ? null : state.search,
      p_sort: `${state.sort.key}_${state.sort.dir}`,
      p_limit: limit,
      p_offset: offset,
    })
    if (error) throw error
    return data as ClientLogAccountRecord[]
  }
  return readTablePage(fetchRows, state, toAccount, (record) => record.total ?? 0)
}

export async function readClientLogAccount(client: SupabaseClient, ownerId: string, scope: ClientLogScope, now: Date): Promise<ClientLogAccount | null> {
  const { data, error } = await client.rpc('fc_admin_list_client_log_accounts', { ...scopeParameters(scope, now), p_owner: ownerId, p_limit: 1 })
  if (error) throw error
  const [record] = data as ClientLogAccountRecord[]
  return record === undefined ? null : toAccount(record)
}

export function readClientLogsPage(client: SupabaseClient, state: TableState, now: Date): Promise<TablePage<ClientLogRow>> {
  const fetchRows = async (offset: number, limit: number): Promise<ClientLogRecord[]> => {
    const { data, error } = await client.rpc('fc_admin_list_client_logs', {
      p_owner: state.filters.owner,
      ...entriesWindowParameters(state, now),
      p_device: state.filters.device ?? null,
      p_app_version: state.filters.version ?? null,
      p_sort: `${state.sort.key}_${state.sort.dir}`,
      p_limit: limit,
      p_offset: offset,
    })
    if (error) throw error
    return data as ClientLogRecord[]
  }
  return readTablePage(fetchRows, state, toRow, (record) => record.total ?? 0)
}

export function clientLogHistogramFilterOf(state: Pick<TableState, 'filters'>): ClientLogHistogramFilter {
  return { ownerId: state.filters.owner ?? null, device: state.filters.device ?? null, appVersion: state.filters.version ?? null }
}

export async function readClientLogsHistogram(client: SupabaseClient, filter: ClientLogHistogramFilter, now: Date): Promise<HistogramHourCount[]> {
  const window = histogramWindow(now)
  const { data, error } = await client.rpc('fc_admin_get_client_logs_histogram', {
    p_owner: filter.ownerId,
    p_from: window.from,
    p_to: null,
    p_device: filter.device,
    p_app_version: filter.appVersion,
  })
  if (error) throw error
  return ((data ?? []) as ClientLogHistogramRecord[]).map(toHourCount)
}
