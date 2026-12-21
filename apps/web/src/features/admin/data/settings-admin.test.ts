import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { setSettingDetails } from './settings-admin'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient

describe('setSettingDetails', () => {
  it('sends the description and the default value', async () => {
    const client = clientReturning({ data: null, error: null })
    await setSettingDetails(client, 'limits.client_log_retention_days', { description: 'Số ngày', defaultValue: 30 })
    expect(client.rpc).toHaveBeenCalledWith('fc_admin_set_setting_details', { p_key: 'limits.client_log_retention_days', p_description: 'Số ngày', p_default_value: 30 })
  })

  it('throws what the server refused with', async () => {
    const refusal = { code: '22023', message: 'expects a number default' }
    await expect(setSettingDetails(clientReturning({ data: null, error: refusal }), 'k', { description: '', defaultValue: 'x' })).rejects.toBe(refusal)
  })
})
