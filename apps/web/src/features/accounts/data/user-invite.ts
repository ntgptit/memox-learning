import type { SupabaseClient } from '@supabase/supabase-js'

export type InviteFailure = 'conflict' | 'forbidden' | 'too_many' | 'invalid_request' | 'unavailable' | 'unreachable' | 'internal'

export class InviteError extends Error {
  readonly code: InviteFailure

  constructor(code: InviteFailure) {
    super(`The invitation failed: ${code}`)
    this.name = 'InviteError'
    this.code = code
  }
}

const KNOWN: readonly string[] = ['conflict', 'forbidden', 'too_many', 'invalid_request', 'unavailable', 'internal']

async function failureOf(error: unknown): Promise<InviteError> {
  const context = typeof error === 'object' && error !== null && 'context' in error ? (error as { context: unknown }).context : null
  if (context instanceof Response) {
    const body = (await context.json().catch(() => ({}))) as { error?: { code?: string } }
    const code = body.error?.code
    if (code !== undefined && KNOWN.includes(code)) return new InviteError(code as InviteFailure)
    return new InviteError('internal')
  }
  return new InviteError('unreachable')
}

export async function inviteUser(client: SupabaseClient, email: string): Promise<string> {
  const { data, error } = await client.functions.invoke('admin-users', { body: { action: 'invite', email } })
  if (error) throw await failureOf(error)
  return (data as { userId: string }).userId
}

export async function readUserAvatarId(client: SupabaseClient, userId: string): Promise<string | null> {
  const { data, error } = await client.rpc('fc_accounts_get_user_avatar', { p_user: userId })
  if (error) throw error
  return typeof data === 'string' ? data : null
}
