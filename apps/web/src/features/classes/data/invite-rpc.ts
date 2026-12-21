import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

import { callClassRpc, type JoinedClass } from './class-rpc'

const inviteSchema = z.object({
  id: z.string(),
  class_id: z.string(),
  expires_at: z.string().nullable(),
  max_uses: z.number().nullable(),
  used_count: z.coerce.number(),
  revoked_at: z.string().nullable(),
  created_at: z.string(),
})
const createdSchema = inviteSchema.extend({ token: z.string() })
const joinedSchema = z.object({ id: z.string(), name: z.string(), already_member: z.boolean() })

export interface InviteLink {
  id: string
  classId: string
  expiresAt: string | null
  maxUses: number | null
  usedCount: number
  revokedAt: string | null
  createdAt: string
}

export interface CreatedInviteLink extends InviteLink {
  token: string
}

const toInvite = (record: z.infer<typeof inviteSchema>): InviteLink => ({
  id: record.id,
  classId: record.class_id,
  expiresAt: record.expires_at,
  maxUses: record.max_uses,
  usedCount: record.used_count,
  revokedAt: record.revoked_at,
  createdAt: record.created_at,
})

export async function createInviteLink(client: SupabaseClient, classId: string, days: number, maxUses: number | null): Promise<CreatedInviteLink> {
  const record = await callClassRpc(client, 'fc_classes_create_class_invite_link', { p_class: classId, p_days: days, p_max_uses: maxUses }, createdSchema)
  return { ...toInvite(record), token: record.token }
}

export async function listInviteLinks(client: SupabaseClient, classId: string): Promise<InviteLink[]> {
  return (await callClassRpc(client, 'fc_classes_list_class_invite_links', { p_class: classId }, z.array(inviteSchema))).map(toInvite)
}

export async function revokeInviteLink(client: SupabaseClient, inviteId: string): Promise<void> {
  await callClassRpc(client, 'fc_classes_revoke_class_invite', { p_invite: inviteId }, z.unknown())
}

export async function joinClassByToken(client: SupabaseClient, token: string): Promise<JoinedClass> {
  const record = await callClassRpc(client, 'fc_classes_join_class_by_token', { p_token: token.trim() }, joinedSchema)
  return { id: record.id, name: record.name, alreadyMember: record.already_member }
}

export function inviteIsLive(invite: InviteLink, now: Date): boolean {
  if (invite.revokedAt !== null) return false
  if (invite.expiresAt !== null && new Date(invite.expiresAt).getTime() <= now.getTime()) return false
  return invite.maxUses === null || invite.usedCount < invite.maxUses
}

export function inviteUrl(origin: string, token: string): string {
  return `${origin}/join/${encodeURIComponent(token)}`
}
