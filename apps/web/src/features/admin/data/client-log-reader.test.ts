import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import type { TableState } from '@/shared/lib/table-state'

import { clientLogHistogramFilterOf, readClientLogAccount, readClientLogAccountsPage, readClientLogsHistogram, readClientLogsPage } from './client-log-reader'

function fakeClient(result: { data: unknown; error: unknown }) {
  const rpc = vi.fn().mockResolvedValue(result)
  return { client: { rpc } as unknown as SupabaseClient, rpc }
}

const now = new Date('2026-11-09T12:00:00.000Z')

const logRecord = {
  total: '4', id: 'l1', received_at: '2026-11-09T10:00:01Z', occurred_at: '2026-11-09T10:00:00Z', level: 'error', logger: 'app-sync', message: 'boom',
  details: 'TypeError: x', device_id: 'dev1', owner_id: 'own1', session_id: 's1', app_version: 'abc1234', context: { online: true }, device: 'Android|app',
}

const accountRecord = { total: '9', owner_id: 'own1', email: 'an@example.com', entries: 12, devices: ['Android|app', 'Windows|Edge'], last_received_at: '2026-11-09T10:00:01Z' }

const accountsState = (overrides: Partial<TableState>): TableState => ({ search: '', filters: {}, sort: { key: 'last', dir: 'desc' }, page: 1, size: 20, ...overrides })

describe('readClientLogAccountsPage', () => {
  it('asks for the accounts of the default scope, the search and sort of the table, one page, with the total', async () => {
    const { client, rpc } = fakeClient({ data: [accountRecord], error: null })
    const page = await readClientLogAccountsPage(client, accountsState({ search: 'an@', sort: { key: 'email', dir: 'asc' }, page: 3 }), now)
    expect(rpc).toHaveBeenCalledWith('fc_admin_list_client_log_accounts', { p_from: '2026-11-08T12:00:00.000Z', p_levels: ['warn', 'error'], p_search: 'an@', p_sort: 'email_asc', p_limit: 20, p_offset: 40 })
    expect(page).toEqual({ rows: [{ id: 'own1', email: 'an@example.com', entries: 12, devices: ['Android|app', 'Windows|Edge'], lastReceivedAt: '2026-11-09T10:00:01Z' }], total: 9 })
  })

  it('takes the level and the period from the filters, sends no search when empty, and throws the server error', async () => {
    const { client, rpc } = fakeClient({ data: [], error: null })
    await readClientLogAccountsPage(client, accountsState({ filters: { level: 'every', period: '1h' } }), now)
    expect(rpc).toHaveBeenCalledWith('fc_admin_list_client_log_accounts', expect.objectContaining({ p_levels: null, p_search: null, p_from: '2026-11-09T11:00:00.000Z' }))
    const failing = fakeClient({ data: null, error: new Error('admin role required') })
    await expect(readClientLogAccountsPage(failing.client, accountsState({}), now)).rejects.toThrow('admin role required')
  })
})

describe('readClientLogAccount', () => {
  it('asks for one account and returns it, or null when it sent nothing that matches', async () => {
    const found = fakeClient({ data: [{ ...accountRecord, entries: '3', devices: null }], error: null })
    expect(await readClientLogAccount(found.client, 'own1', { level: 'error', period: '7d' }, now)).toEqual({
      id: 'own1', email: 'an@example.com', entries: 3, devices: [], lastReceivedAt: '2026-11-09T10:00:01Z',
    })
    expect(found.rpc).toHaveBeenCalledWith('fc_admin_list_client_log_accounts', { p_from: '2026-11-02T12:00:00.000Z', p_levels: ['error'], p_owner: 'own1', p_limit: 1 })
    const none = fakeClient({ data: [], error: null })
    expect(await readClientLogAccount(none.client, 'own1', { level: 'error', period: '7d' }, now)).toBeNull()
  })
})

describe('readClientLogsPage', () => {
  it("asks for one account's logs by kind of device and version, one page, and maps the rows with the total", async () => {
    const { client, rpc } = fakeClient({ data: [logRecord], error: null })
    const state = accountsState({ filters: { owner: 'own1', device: 'Android|app', version: 'abc1234' }, sort: { key: 'received', dir: 'desc' }, page: 2, size: 50 })
    const page = await readClientLogsPage(client, state, now)
    expect(rpc).toHaveBeenCalledWith('fc_admin_list_client_logs', {
      p_owner: 'own1', p_from: '2026-11-08T12:00:00.000Z', p_levels: ['warn', 'error'], p_device: 'Android|app', p_app_version: 'abc1234', p_sort: 'received_desc', p_limit: 50, p_offset: 50,
    })
    expect(page.total).toBe(4)
    expect(page.rows).toEqual([
      {
        id: 'l1', receivedAt: '2026-11-09T10:00:01Z', occurredAt: '2026-11-09T10:00:00Z', level: 'error', logger: 'app-sync', message: 'boom', details: 'TypeError: x',
        deviceId: 'dev1', ownerId: 'own1', sessionId: 's1', appVersion: 'abc1234', context: { online: true }, device: 'Android|app',
      },
    ])
  })

  it('throws the server error', async () => {
    const failing = fakeClient({ data: null, error: new Error('admin role required') })
    await expect(readClientLogsPage(failing.client, accountsState({ filters: { owner: 'own1' } }), now)).rejects.toThrow('admin role required')
  })

  it('asks the server for one hour of the histogram, so the rows and the total of every page are those of that hour', async () => {
    const { client, rpc } = fakeClient({ data: [logRecord], error: null })
    const state = accountsState({ filters: { owner: 'own1', hour: '2026-11-09T10:00:00.000Z' }, sort: { key: 'received', dir: 'desc' }, page: 2 })
    const page = await readClientLogsPage(client, state, now)
    expect(rpc).toHaveBeenCalledWith('fc_admin_list_client_logs', {
      p_owner: 'own1', p_from: '2026-11-09T10:00:00.000Z', p_to: '2026-11-09T11:00:00.000Z', p_levels: ['warn', 'error'], p_device: null, p_app_version: null, p_sort: 'received_desc', p_limit: 20, p_offset: 20,
    })
    expect(page.total).toBe(4)
  })

  it('sends no p_to without an hour, so an older server still answers', async () => {
    const { client, rpc } = fakeClient({ data: [], error: null })
    await readClientLogsPage(client, accountsState({ filters: { owner: 'own1', hour: 'not an hour' } }), now)
    expect(rpc.mock.calls[0]?.[1]).not.toHaveProperty('p_to')
  })
})

describe('readClientLogsHistogram', () => {
  it('asks for the counts per hour of the last 24 hours of one account, by device and version, and maps them', async () => {
    const { client, rpc } = fakeClient({ data: [{ hour_start: '2026-11-09T03:00:00+00:00', errors: '80', warnings: 40 }], error: null })
    const filter = clientLogHistogramFilterOf({ filters: { owner: 'own1', device: 'Android|app', level: 'error', hour: '2026-11-09T03:00:00.000Z' } })
    expect(filter).toEqual({ ownerId: 'own1', device: 'Android|app', appVersion: null })
    expect(await readClientLogsHistogram(client, filter, now)).toEqual([{ hourStart: '2026-11-09T03:00:00.000Z', errors: 80, warnings: 40 }])
    expect(rpc).toHaveBeenCalledWith('fc_admin_get_client_logs_histogram', { p_owner: 'own1', p_from: '2026-11-08T13:00:00.000Z', p_to: null, p_device: 'Android|app', p_app_version: null })
  })

  it('reads no rows as no counts, supports null owner for all accounts, and throws the server error', async () => {
    const allAccounts = fakeClient({ data: [{ hour_start: '2026-11-09T03:00:00+00:00', errors: 2, warnings: 1 }], error: null })
    expect(clientLogHistogramFilterOf({ filters: {} })).toEqual({ ownerId: null, device: null, appVersion: null })
    expect(await readClientLogsHistogram(allAccounts.client, { ownerId: null, device: null, appVersion: null }, now)).toEqual([{ hourStart: '2026-11-09T03:00:00.000Z', errors: 2, warnings: 1 }])
    expect(allAccounts.rpc).toHaveBeenCalledWith('fc_admin_get_client_logs_histogram', { p_owner: null, p_from: '2026-11-08T13:00:00.000Z', p_to: null, p_device: null, p_app_version: null })
    expect(await readClientLogsHistogram(fakeClient({ data: null, error: null }).client, { ownerId: 'own1', device: null, appVersion: null }, now)).toEqual([])
    const failing = fakeClient({ data: null, error: new Error('admin role required') })
    await expect(readClientLogsHistogram(failing.client, { ownerId: 'own1', device: null, appVersion: null }, now)).rejects.toThrow('admin role required')
  })
})
