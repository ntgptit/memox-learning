import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { createInviteLink, inviteIsLive, inviteUrl, joinClassByToken, listInviteLinks, revokeInviteLink, type InviteLink } from './invite-rpc'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient
const record = { id: 'i1', class_id: 'c1', expires_at: '2026-11-21T00:00:00Z', max_uses: 30, used_count: 3, revoked_at: null, created_at: '2026-11-14T00:00:00Z' }
const invite: InviteLink = { id: 'i1', classId: 'c1', expiresAt: '2026-11-21T00:00:00Z', maxUses: 30, usedCount: 3, revokedAt: null, createdAt: '2026-11-14T00:00:00Z' }

describe('invite links', () => {
  it('creates a link and keeps its token, lists and revokes', async () => {
    const client = clientReturning({ data: { ...record, token: 'abc' }, error: null })
    await expect(createInviteLink(client, 'c1', 7, null)).resolves.toEqual({ ...invite, token: 'abc' })
    expect(client.rpc).toHaveBeenCalledWith('fc_classes_create_class_invite_link', { p_class: 'c1', p_days: 7, p_max_uses: null })
    await expect(listInviteLinks(clientReturning({ data: [record], error: null }), 'c1')).resolves.toEqual([invite])
    const revoking = clientReturning({ data: null, error: null })
    await revokeInviteLink(revoking, 'i1')
    expect(revoking.rpc).toHaveBeenCalledWith('fc_classes_revoke_class_invite', { p_invite: 'i1' })
  })

  it('joins with a trimmed token; a full link and an unusable one are told apart', async () => {
    const client = clientReturning({ data: { id: 'c1', name: 'Lớp', already_member: false }, error: null })
    await expect(joinClassByToken(client, ' abc ')).resolves.toEqual({ id: 'c1', name: 'Lớp', alreadyMember: false })
    expect(client.rpc).toHaveBeenCalledWith('fc_classes_join_class_by_token', { p_token: 'abc' })
    await expect(joinClassByToken(clientReturning({ data: null, error: { code: '53400', message: 'full' } }), 'x')).rejects.toMatchObject({ kind: 'full' })
    await expect(joinClassByToken(clientReturning({ data: null, error: { code: 'P0002', message: 'no class' } }), 'x')).rejects.toMatchObject({ kind: 'no-class' })
  })

  it('a link is in use until it is revoked, expired or full', () => {
    const now = new Date('2026-11-15T00:00:00Z')
    expect(inviteIsLive(invite, now)).toBe(true)
    expect(inviteIsLive({ ...invite, revokedAt: '2026-11-14T01:00:00Z' }, now)).toBe(false)
    expect(inviteIsLive({ ...invite, expiresAt: '2026-11-15T00:00:00Z' }, now)).toBe(false)
    expect(inviteIsLive({ ...invite, usedCount: 30 }, now)).toBe(false)
    expect(inviteIsLive({ ...invite, maxUses: null, usedCount: 999 }, now)).toBe(true)
  })

  it('builds the address a learner opens', () => {
    expect(inviteUrl('https://app.example', 'a/b')).toBe('https://app.example/join/a%2Fb')
  })
})
