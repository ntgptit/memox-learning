import type { SupabaseClient } from '@supabase/supabase-js'

import { readTablePage, type TablePage, type TableState } from '@/shared/lib/table-state'

import { auditPeriodStart, type AuditPeriod } from '../domain/audit-log-filter'

export interface AuditLogRow {
  id: number
  occurredAt: string
  actorId: string | null
  actorEmail: string | null
  action: string
  targetType: string
  targetId: string | null
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  reason: string | null
}

interface AuditLogRecord {
  id: number
  occurred_at: string
  actor_id: string | null
  actor_email: string | null
  action: string
  target_type: string
  target_id: string | null
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  reason: string | null
  total: number | string
}

function toRow(record: AuditLogRecord): AuditLogRow {
  return {
    id: record.id,
    occurredAt: record.occurred_at,
    actorId: record.actor_id,
    actorEmail: record.actor_email,
    action: record.action,
    targetType: record.target_type,
    targetId: record.target_id,
    before: record.before,
    after: record.after,
    reason: record.reason,
  }
}

export function readAuditLogsPage(client: SupabaseClient, state: TableState, now: Date): Promise<TablePage<AuditLogRow>> {
  const target = state.filters.target
  const fetchRows = async (offset: number, limit: number): Promise<AuditLogRecord[]> => {
    const { data, error } = await client.rpc('fc_admin_list_audit_logs', {
      p_action: state.filters.action ?? null,
      p_target_type: target === undefined ? null : 'user',
      p_target_id: target ?? null,
      p_from: auditPeriodStart(state.filters.period as AuditPeriod | undefined, now),
      p_search: state.search === '' ? null : state.search,
      p_sort: `${state.sort.key}_${state.sort.dir}`,
      p_limit: limit,
      p_offset: offset,
    })
    if (error) throw error
    return data as AuditLogRecord[]
  }
  return readTablePage(fetchRows, state, toRow, (record) => record.total)
}
