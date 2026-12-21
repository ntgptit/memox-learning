import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { listClientLogIssues, setClientLogIssueStatus } from './client-log-issues'

function clientAnswering(data: unknown, error: unknown = null) {
  const rpc = vi.fn(async () => ({ data, error }))
  return { client: { rpc } as unknown as SupabaseClient, rpc }
}

const RECORD = {
  fingerprint: 'a'.repeat(32),
  pattern: 'app-sync · PowerSync connect failed · ',
  logger: 'app-sync',
  level: 'error',
  sample_message: 'PowerSync connect failed',
  sample_details: null,
  lines: '12',
  sessions: 3,
  owners: '1',
  devices: 2,
  first_seen: '2026-12-11T10:00:00Z',
  last_seen: '2026-12-18T09:00:00Z',
  app_versions: ['a1b2c3d'],
  envs: ['production'],
  daily: ['0', 0, 1, 2, 3, 4, '2'],
  is_new: false,
  is_regressed: true,
  status: 'resolved',
  defect_id: '2026-12-18-sync',
  note: null,
}

describe('listClientLogIssues', () => {
  it('sends the filter as the RPC parameters and reads counts as numbers', async () => {
    const { client, rpc } = clientAnswering([RECORD])
    const issues = await listClientLogIssues(client, { from: '2026-12-11T10:00:00.000Z', envs: ['production'], automated: false, levels: ['warn', 'error'] })
    expect(rpc).toHaveBeenCalledWith('fc_admin_list_client_log_issues', { p_from: '2026-12-11T10:00:00.000Z', p_envs: ['production'], p_automated: false, p_levels: ['warn', 'error'] })
    expect(issues[0]).toMatchObject({ lines: 12, owners: 1, daily: [0, 0, 1, 2, 3, 4, 2], isRegressed: true, sampleMessage: 'PowerSync connect failed', defectId: '2026-12-18-sync' })
  })

  it('reads no rows as an empty list and throws the RPC error', async () => {
    expect(await listClientLogIssues(clientAnswering(null).client, { from: 'x', envs: null, automated: null, levels: ['error'] })).toEqual([])
    await expect(listClientLogIssues(clientAnswering(null, new Error('denied')).client, { from: 'x', envs: null, automated: null, levels: ['error'] })).rejects.toThrow('denied')
  })
})

describe('setClientLogIssueStatus', () => {
  it('sends blank fields as null and the fixed version only with resolved', async () => {
    const { client, rpc } = clientAnswering(null)
    await setClientLogIssueStatus(client, { fingerprint: 'f', status: 'acknowledged', note: '  ', defectId: ' 2026-12-18-x ', resolvedInVersion: 'b2c3d4e' })
    expect(rpc).toHaveBeenLastCalledWith('fc_admin_set_client_log_issue_status', { p_fingerprint: 'f', p_status: 'acknowledged', p_note: null, p_defect_id: '2026-12-18-x', p_resolved_in_version: null })
    await setClientLogIssueStatus(client, { fingerprint: 'f', status: 'resolved', note: 'fixed', defectId: '', resolvedInVersion: 'b2c3d4e' })
    expect(rpc).toHaveBeenLastCalledWith('fc_admin_set_client_log_issue_status', { p_fingerprint: 'f', p_status: 'resolved', p_note: 'fixed', p_defect_id: null, p_resolved_in_version: 'b2c3d4e' })
  })
})
