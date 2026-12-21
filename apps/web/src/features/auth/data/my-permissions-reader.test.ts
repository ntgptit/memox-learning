import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { readMyPermissions } from './my-permissions-reader'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient

describe('readMyPermissions', () => {
  it('returns the permission codes', async () => {
    const client = clientReturning({ data: ['audit.view', 'users.view'], error: null })
    await expect(readMyPermissions(client)).resolves.toEqual(['audit.view', 'users.view'])
    expect(client.rpc).toHaveBeenCalledWith('fc_accounts_list_my_permissions')
  })

  it('returns no permission for an empty or malformed answer', async () => {
    await expect(readMyPermissions(clientReturning({ data: [], error: null }))).resolves.toEqual([])
    await expect(readMyPermissions(clientReturning({ data: null, error: null }))).resolves.toEqual([])
    await expect(readMyPermissions(clientReturning({ data: [1, 'audit.view'], error: null }))).resolves.toEqual(['audit.view'])
  })

  it('throws the server error', async () => {
    await expect(readMyPermissions(clientReturning({ data: null, error: new Error('boom') }))).rejects.toThrow('boom')
  })
})
