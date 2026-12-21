import type { SupabaseClient } from '@supabase/supabase-js'

import { parseAdminMessages, parseInboxRows, type AdminMessage, type ConversationStatus, type InboxRow } from '../domain/support-admin'

export class SupportAdminError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'SupportAdminError'
    this.code = code
  }
}

async function call(client: SupabaseClient, name: string, args: Record<string, unknown>): Promise<unknown> {
  let response
  try {
    response = await client.rpc(name, args)
  } catch (error) {
    throw new SupportAdminError('', error instanceof Error ? error.message : 'no answer')
  }
  if (response.error !== null) throw new SupportAdminError(response.error.code, response.error.message)
  return response.data as unknown
}

export interface InboxQuery {
  status: ConversationStatus | null
  query: string
  before: string | null
  limit: number
}

export async function listConversations(client: SupabaseClient, query: InboxQuery): Promise<InboxRow[]> {
  const data = await call(client, 'fc_support_list_conversations', {
    p_status: query.status,
    p_query: query.query.trim() === '' ? null : query.query.trim(),
    p_before: query.before,
    p_limit: query.limit,
  })
  return parseInboxRows(data)
}

export async function listMessages(client: SupabaseClient, conversationId: string, before: string | null, limit: number): Promise<AdminMessage[]> {
  return parseAdminMessages(await call(client, 'fc_support_list_messages', { p_conversation: conversationId, p_before: before, p_limit: limit }))
}

export async function replyToUser(client: SupabaseClient, userId: string, id: string, body: string): Promise<void> {
  await call(client, 'fc_support_create_reply', { p_user_id: userId, p_id: id, p_body: body })
}

export async function markConversationRead(client: SupabaseClient, conversationId: string): Promise<void> {
  await call(client, 'fc_support_mark_read', { p_conversation: conversationId })
}

export async function setConversationStatus(client: SupabaseClient, conversationId: string, status: 'open' | 'closed'): Promise<void> {
  await call(client, 'fc_support_set_status', { p_conversation: conversationId, p_status: status })
}

export async function hideMessage(client: SupabaseClient, messageId: string, reason: string): Promise<void> {
  await call(client, 'fc_support_hide_message', { p_message: messageId, p_reason: reason })
}

export async function blockUser(client: SupabaseClient, userId: string, until: string | null, reason: string | null): Promise<void> {
  await call(client, 'fc_support_block_user', { p_user_id: userId, p_until: until, p_reason: reason })
}
