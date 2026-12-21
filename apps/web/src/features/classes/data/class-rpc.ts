import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

import { illustrationKeyField } from '@/shared/lib/illustration-key-schema'

const teachingClassSchema = z.object({
  id: z.string(),
  name: z.string(),
  join_code: z.string(),
  join_code_enabled: z.boolean(),
  archived_at: z.string().nullable(),
  created_at: z.string(),
  student_count: z.coerce.number(),
  show_student_list: z.boolean().optional(),
  can_manage: z.boolean().optional(),
  org_id: z.string().nullable().optional(),
  org_name: z.string().nullable().optional(),
  illustration_key: illustrationKeyField,
})

const memberSchema = z.object({ user_id: z.string(), display_name: z.string().nullable(), joined_at: z.string() })
const myClassSchema = z.object({
  id: z.string(),
  name: z.string(),
  teacher_name: z.string().nullable(),
  joined_at: z.string(),
  archived_at: z.string().nullable(),
  show_student_list: z.boolean().optional(),
  illustration_key: illustrationKeyField,
})
const rosterSchema = z.array(z.object({ user_id: z.string(), display_name: z.string().nullable() }))
const joinedSchema = z.object({ id: z.string(), name: z.string(), already_member: z.boolean() })
const profileSchema = z.object({ display_name: z.string() }).nullable()
const capabilitySchema = z.object({ scope_kind: z.enum(['personal', 'class', 'organization']), scope_id: z.string().nullable(), capability: z.string() })

export interface TeachingClass {
  id: string
  name: string
  joinCode: string
  joinCodeEnabled: boolean
  archivedAt: string | null
  createdAt: string
  studentCount: number
  showStudentList: boolean
  illustrationKey: number | null
  canManage?: boolean
  org?: { id: string; name: string }
}

export interface ClassMember {
  userId: string
  displayName: string | null
  joinedAt: string
}

export interface MyClass {
  id: string
  name: string
  teacherName: string | null
  joinedAt: string
  archivedAt: string | null
  showStudentList: boolean
  illustrationKey: number | null
}

export interface Classmate {
  userId: string
  displayName: string | null
}

export interface JoinedClass {
  id: string
  name: string
  alreadyMember: boolean
}

export interface Capability {
  scopeKind: 'personal' | 'class' | 'organization'
  scopeId: string | null
  capability: string
}

export type ClassErrorKind = 'not-allowed' | 'archived' | 'no-class' | 'needs-name' | 'invalid' | 'full' | 'unknown'

export class ClassError extends Error {
  readonly kind: ClassErrorKind

  constructor(kind: ClassErrorKind, cause: unknown) {
    super(`class rpc failed: ${kind}`, { cause })
    this.name = 'ClassError'
    this.kind = kind
  }
}

const KIND_OF_CODE: Record<string, ClassErrorKind> = {
  '42501': 'not-allowed',
  P0002: 'no-class',
  '23502': 'needs-name',
  '23514': 'invalid',
  '22023': 'invalid',
  '53400': 'full',
}

function classError(error: { code?: string; message?: string }): ClassError {
  const kind = error.code === '23514' && /archived/.test(error.message ?? '') ? 'archived' : (KIND_OF_CODE[error.code ?? ''] ?? 'unknown')
  return new ClassError(kind, error)
}

export async function callClassRpc<T>(client: SupabaseClient, fn: string, args: Record<string, unknown> | undefined, schema: z.ZodType<T>): Promise<T> {
  const { data, error } = args === undefined ? await client.rpc(fn) : await client.rpc(fn, args)
  if (error) throw classError(error)
  return schema.parse(data)
}

const toTeachingClass = (record: z.infer<typeof teachingClassSchema>): TeachingClass => ({
  id: record.id,
  name: record.name,
  joinCode: record.join_code,
  joinCodeEnabled: record.join_code_enabled,
  archivedAt: record.archived_at,
  createdAt: record.created_at,
  studentCount: record.student_count,
  showStudentList: record.show_student_list ?? false,
  illustrationKey: record.illustration_key,
  ...(record.can_manage === undefined ? {} : { canManage: record.can_manage }),
  ...(record.org_id === null || record.org_id === undefined ? {} : { org: { id: record.org_id, name: record.org_name ?? '' } }),
})

export async function getMyDisplayName(client: SupabaseClient): Promise<string | null> {
  return (await callClassRpc(client, 'fc_accounts_get_my_profile', undefined, profileSchema))?.display_name ?? null
}

export async function setMyDisplayName(client: SupabaseClient, name: string): Promise<string> {
  return (await callClassRpc(client, 'fc_accounts_set_my_display_name', { p_name: name }, z.object({ display_name: z.string() }))).display_name
}

export async function listTeachingClasses(client: SupabaseClient): Promise<TeachingClass[]> {
  return (await callClassRpc(client, 'fc_classes_list_my_teaching_classes', undefined, z.array(teachingClassSchema))).map(toTeachingClass)
}

export async function getClass(client: SupabaseClient, id: string): Promise<TeachingClass> {
  return toTeachingClass(await callClassRpc(client, 'fc_classes_get_class', { p_class: id }, teachingClassSchema))
}

export async function createClass(client: SupabaseClient, name: string, orgId?: string): Promise<TeachingClass> {
  return toTeachingClass(await callClassRpc(client, 'fc_classes_create_class', { p_name: name, ...(orgId === undefined ? {} : { p_org: orgId }) }, teachingClassSchema))
}

export async function renameClass(client: SupabaseClient, id: string, name: string): Promise<TeachingClass> {
  return toTeachingClass(await callClassRpc(client, 'fc_classes_update_class', { p_class: id, p_name: name }, teachingClassSchema))
}

export async function setClassArchived(client: SupabaseClient, id: string, archived: boolean): Promise<TeachingClass> {
  return toTeachingClass(await callClassRpc(client, 'fc_classes_set_class_archived', { p_class: id, p_archived: archived }, teachingClassSchema))
}

export async function rotateJoinCode(client: SupabaseClient, id: string): Promise<TeachingClass> {
  return toTeachingClass(await callClassRpc(client, 'fc_classes_rotate_class_join_code', { p_class: id }, teachingClassSchema))
}

export async function setJoinCodeEnabled(client: SupabaseClient, id: string, enabled: boolean): Promise<TeachingClass> {
  return toTeachingClass(await callClassRpc(client, 'fc_classes_set_class_join_code_enabled', { p_class: id, p_enabled: enabled }, teachingClassSchema))
}

export async function listClassMembers(client: SupabaseClient, id: string): Promise<ClassMember[]> {
  return (await callClassRpc(client, 'fc_classes_list_class_members', { p_class: id }, z.array(memberSchema))).map((record) => ({
    userId: record.user_id,
    displayName: record.display_name,
    joinedAt: record.joined_at,
  }))
}

export async function removeClassMember(client: SupabaseClient, classId: string, userId: string): Promise<void> {
  await callClassRpc(client, 'fc_classes_remove_class_member', { p_class: classId, p_user: userId }, z.unknown())
}

export async function joinClassByCode(client: SupabaseClient, code: string): Promise<JoinedClass> {
  const record = await callClassRpc(client, 'fc_classes_join_class_by_code', { p_code: code.trim() }, joinedSchema)
  return { id: record.id, name: record.name, alreadyMember: record.already_member }
}

export async function leaveClass(client: SupabaseClient, id: string): Promise<void> {
  await callClassRpc(client, 'fc_classes_leave_class', { p_class: id }, z.unknown())
}

export async function listMyClasses(client: SupabaseClient): Promise<MyClass[]> {
  return (await callClassRpc(client, 'fc_classes_list_my_classes', undefined, z.array(myClassSchema))).map((record) => ({
    id: record.id,
    name: record.name,
    teacherName: record.teacher_name,
    joinedAt: record.joined_at,
    archivedAt: record.archived_at,
    showStudentList: record.show_student_list ?? false,
    illustrationKey: record.illustration_key,
  }))
}

export async function setClassIllustration(client: SupabaseClient, id: string, illustrationKey: number | null): Promise<TeachingClass> {
  return toTeachingClass(await callClassRpc(client, 'fc_classes_set_class_illustration', { p_class: id, p_illustration_key: illustrationKey }, teachingClassSchema))
}

export async function createClassWithIllustration(client: SupabaseClient, name: string, illustrationKey: number | null): Promise<{ created: TeachingClass; illustrationSaved: boolean }> {
  const created = await createClass(client, name)
  if (illustrationKey === null) return { created, illustrationSaved: true }
  try {
    return { created: await setClassIllustration(client, created.id, illustrationKey), illustrationSaved: true }
  } catch {
    return { created, illustrationSaved: false }
  }
}

export async function renameClassWithIllustration(client: SupabaseClient, id: string, name: string, illustrationKey: number | null, storedKey: number | null): Promise<void> {
  await renameClass(client, id, name)
  if (illustrationKey !== storedKey) await setClassIllustration(client, id, illustrationKey)
}

export async function setShowStudentList(client: SupabaseClient, id: string, show: boolean): Promise<TeachingClass> {
  return toTeachingClass(await callClassRpc(client, 'fc_classes_set_class_show_student_list', { p_class: id, p_show: show }, teachingClassSchema))
}

export async function listClassRoster(client: SupabaseClient, id: string): Promise<Classmate[]> {
  return (await callClassRpc(client, 'fc_classes_list_class_roster', { p_class: id }, rosterSchema)).map((record) => ({ userId: record.user_id, displayName: record.display_name }))
}

export async function listMyCapabilities(client: SupabaseClient): Promise<Capability[]> {
  return (await callClassRpc(client, 'fc_accounts_get_my_capabilities', undefined, z.array(capabilitySchema))).map((record) => ({
    scopeKind: record.scope_kind,
    scopeId: record.scope_id,
    capability: record.capability,
  }))
}

export function canTeach(capabilities: readonly Capability[]): boolean {
  return capabilities.some((item) => item.capability === 'class.create' || item.scopeKind === 'class')
}
