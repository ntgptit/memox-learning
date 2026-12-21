import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { inviteUser, readUserAvatarId } from './user-invite'

const functionsReturning = (result: { data?: unknown; error?: unknown }) => ({ functions: { invoke: vi.fn().mockResolvedValue({ data: null, error: null, ...result }) } }) as unknown as SupabaseClient

const refused = (status: number, code: string) => ({ error: Object.assign(new Error('non-2xx'), { context: new Response(JSON.stringify({ error: { code } }), { status }) }) })

describe('inviteUser', () => {
  it('sends only the address to the admin-users function and returns the new id', async () => {
    const client = functionsReturning({ data: { userId: 'u9' } })
    await expect(inviteUser(client, 'new@example.com')).resolves.toBe('u9')
    expect(client.functions.invoke).toHaveBeenCalledWith('admin-users', { body: { action: 'invite', email: 'new@example.com' } })
  })

  it('turns the function\'s refusal into a code', async () => {
    await expect(inviteUser(functionsReturning(refused(409, 'conflict')), 'a@b.co')).rejects.toMatchObject({ code: 'conflict' })
    await expect(inviteUser(functionsReturning(refused(403, 'forbidden')), 'a@b.co')).rejects.toMatchObject({ code: 'forbidden' })
    await expect(inviteUser(functionsReturning(refused(429, 'too_many')), 'a@b.co')).rejects.toMatchObject({ code: 'too_many' })
    await expect(inviteUser(functionsReturning(refused(500, 'weird')), 'a@b.co')).rejects.toMatchObject({ code: 'internal' })
  })

  it('says unreachable when the function did not answer at all', async () => {
    await expect(inviteUser(functionsReturning({ error: new Error('network') }), 'a@b.co')).rejects.toMatchObject({ code: 'unreachable' })
  })
})

describe('readUserAvatarId', () => {
  it('reads the id or null', async () => {
    const client = (data: unknown) => ({ rpc: vi.fn().mockResolvedValue({ data, error: null }) }) as unknown as SupabaseClient
    expect(await readUserAvatarId(client('a1'), 'u1')).toBe('a1')
    expect(await readUserAvatarId(client(null), 'u1')).toBeNull()
  })
})
