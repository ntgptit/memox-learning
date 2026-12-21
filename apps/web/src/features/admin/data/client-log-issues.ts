import type { SupabaseClient } from '@supabase/supabase-js'

import type { ClientLogLevel } from '../domain/client-log-filter'
import type { LogIssueFilter, LogIssueStatus } from '../domain/log-issue-table'

export interface ClientLogIssue {
  fingerprint: string
  pattern: string
  logger: string
  level: ClientLogLevel
  sampleMessage: string
  sampleDetails: string | null
  lines: number
  sessions: number
  owners: number
  devices: number
  firstSeen: string
  lastSeen: string
  appVersions: readonly string[]
  envs: readonly string[]
  daily: readonly number[]
  isNew: boolean
  isRegressed: boolean
  status: LogIssueStatus
  defectId: string | null
  note: string | null
}

interface ClientLogIssueRecord {
  fingerprint: string
  pattern: string
  logger: string
  level: ClientLogLevel
  sample_message: string
  sample_details: string | null
  lines: number | string
  sessions: number | string
  owners: number | string
  devices: number | string
  first_seen: string
  last_seen: string
  app_versions: string[] | null
  envs: string[] | null
  daily: (number | string)[] | null
  is_new: boolean
  is_regressed: boolean
  status: LogIssueStatus
  defect_id: string | null
  note: string | null
}

function toIssue(record: ClientLogIssueRecord): ClientLogIssue {
  return {
    fingerprint: record.fingerprint,
    pattern: record.pattern,
    logger: record.logger,
    level: record.level,
    sampleMessage: record.sample_message,
    sampleDetails: record.sample_details,
    lines: Number(record.lines),
    sessions: Number(record.sessions),
    owners: Number(record.owners),
    devices: Number(record.devices),
    firstSeen: record.first_seen,
    lastSeen: record.last_seen,
    appVersions: record.app_versions ?? [],
    envs: record.envs ?? [],
    daily: (record.daily ?? []).map(Number),
    isNew: record.is_new,
    isRegressed: record.is_regressed,
    status: record.status,
    defectId: record.defect_id,
    note: record.note,
  }
}

export async function listClientLogIssues(client: SupabaseClient, filter: LogIssueFilter): Promise<ClientLogIssue[]> {
  const { data, error } = await client.rpc('fc_admin_list_client_log_issues', {
    p_from: filter.from,
    p_envs: filter.envs,
    p_automated: filter.automated,
    p_levels: filter.levels,
  })
  if (error) throw error
  return ((data ?? []) as ClientLogIssueRecord[]).map(toIssue)
}

export interface ClientLogIssueStatusInput {
  fingerprint: string
  status: LogIssueStatus
  note: string
  defectId: string
  resolvedInVersion: string
}

const blankToNull = (value: string): string | null => (value.trim() === '' ? null : value.trim())

export async function setClientLogIssueStatus(client: SupabaseClient, input: ClientLogIssueStatusInput): Promise<void> {
  const { error } = await client.rpc('fc_admin_set_client_log_issue_status', {
    p_fingerprint: input.fingerprint,
    p_status: input.status,
    p_note: blankToNull(input.note),
    p_defect_id: blankToNull(input.defectId),
    p_resolved_in_version: input.status === 'resolved' ? blankToNull(input.resolvedInVersion) : null,
  })
  if (error) throw error
}
