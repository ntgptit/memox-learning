import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { blockUser, hideMessage, listConversations, listMessages, markConversationRead, replyToUser, setConversationStatus, SupportAdminError } from './support-admin-rpc'

function client(result: unknown) {
  const rpc = vi.fn(() => (result instanceof Error ? Promise.reject(result) : Promise.resolve(result)))
  return { client: { rpc } as unknown as SupabaseClient, rpc }
}

describe('support admin RPC', () => {
  it('lists the inbox with the status, the search text (null when blank), the page and the size', async () => {
    const { client: c, rpc } = client({ data: [{ id: 'c1', user_id: 'u1', status: 'open', last_message_at: 'x' }], error: null })
    expect(await listConversations(c, { status: 'open', query: '  lan ', before: null, limit: 30 })).toHaveLength(1)
    expect(rpc).toHaveBeenCalledWith('fc_support_list_conversations', { p_status: 'open', p_query: 'lan', p_before: null, p_limit: 30 })
    await listConversations(c, { status: null, query: ' ', before: '2026-11-25T00:00:00Z', limit: 30 })
    expect(rpc).toHaveBeenLastCalledWith('fc_support_list_conversations', { p_status: null, p_query: null, p_before: '2026-11-25T00:00:00Z', p_limit: 30 })
  })

  it('reads a page of messages', async () => {
    const { client: c, rpc } = client({ data: [{ id: 'm1', created_at: '2026-11-25T09:00:00Z', sender_kind: 'user' }], error: null })
    expect(await listMessages(c, 'c1', null, 50)).toHaveLength(1)
    expect(rpc).toHaveBeenCalledWith('fc_support_list_messages', { p_conversation: 'c1', p_before: null, p_limit: 50 })
  })

  it('calls each action with the arguments the routine takes', async () => {
    const { client: c, rpc } = client({ data: null, error: null })
    await replyToUser(c, 'u1', 'id-1', 'hello')
    await markConversationRead(c, 'c1')
    await setConversationStatus(c, 'c1', 'closed')
    await hideMessage(c, 'm1', 'spam')
    await blockUser(c, 'u1', 'infinity', 'abuse')
    await blockUser(c, 'u1', null, null)
    expect(rpc.mock.calls).toEqual([
      ['fc_support_create_reply', { p_user_id: 'u1', p_id: 'id-1', p_body: 'hello' }],
      ['fc_support_mark_read', { p_conversation: 'c1' }],
      ['fc_support_set_status', { p_conversation: 'c1', p_status: 'closed' }],
      ['fc_support_hide_message', { p_message: 'm1', p_reason: 'spam' }],
      ['fc_support_block_user', { p_user_id: 'u1', p_until: 'infinity', p_reason: 'abuse' }],
      ['fc_support_block_user', { p_user_id: 'u1', p_until: null, p_reason: null }],
    ])
  })

  it('throws the server code of a refusal, and an empty code for a request that got no answer', async () => {
    await expect(replyToUser(client({ data: null, error: { code: '42501', message: 'no' } }).client, 'u1', 'i', 'x')).rejects.toMatchObject({ code: '42501' })
    const error = await replyToUser(client(new TypeError('Failed to fetch')).client, 'u1', 'i', 'x').catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(SupportAdminError)
    expect(error).toMatchObject({ code: '' })
  })
})
