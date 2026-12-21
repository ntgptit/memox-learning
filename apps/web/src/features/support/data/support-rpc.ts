import type { SupabaseClient } from '@supabase/supabase-js'

import { classifySendError, type SendFailure } from '../domain/support-chat'

export class SendSupportMessageError extends Error {
  readonly failure: SendFailure
  readonly blockedUntil: string | null

  constructor(failure: SendFailure, message: string, blockedUntil: string | null = null) {
    super(message)
    this.name = 'SendSupportMessageError'
    this.failure = failure
    this.blockedUntil = blockedUntil
  }
}

export interface SendSupportMessageResult {
  duplicate: boolean
}

export async function sendSupportMessage(client: SupabaseClient, id: string, body: string): Promise<SendSupportMessageResult> {
  let response
  try {
    response = await client.rpc('fc_support_send_message', { p_id: id, p_body: body })
  } catch (error) {
    throw new SendSupportMessageError('network', error instanceof Error ? error.message : 'no answer')
  }
  if (response.error !== null) {
    const failure = classifySendError(response.error.code)
    throw new SendSupportMessageError(failure, response.error.message, failure === 'blocked' ? (response.error.details ?? null) : null)
  }
  const data = response.data as { duplicate?: unknown } | null
  return { duplicate: data?.duplicate === true }
}
