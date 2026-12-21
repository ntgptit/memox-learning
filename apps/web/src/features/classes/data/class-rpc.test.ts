import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import {
  canTeach,
  ClassError,
  createClass,
  getMyDisplayName,
  joinClassByCode,
  listClassMembers,
  listMyCapabilities,
  listClassRoster,
  listMyClasses,
  setShowStudentList,
  listTeachingClasses,
  removeClassMember,
  setClassArchived,
  setClassIllustration,
  createClassWithIllustration,
  renameClassWithIllustration,
} from './class-rpc'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient
const classRecord = { id: 'c1', name: 'TOPIK I', join_code: 'ABCD2345', join_code_enabled: true, archived_at: null, created_at: '2026-11-14T00:00:00Z', student_count: '3' }

async function getClassKey(record: Record<string, unknown>): Promise<number | null> {
  const [teaching] = await listTeachingClasses(clientReturning({ data: [record], error: null }))
  return teaching?.illustrationKey ?? null
}

describe('class rpc data', () => {
  it('lists teaching classes with the student count as a number', async () => {
    const client = clientReturning({ data: [classRecord], error: null })
    await expect(listTeachingClasses(client)).resolves.toEqual([
      { id: 'c1', name: 'TOPIK I', joinCode: 'ABCD2345', joinCodeEnabled: true, archivedAt: null, createdAt: '2026-11-14T00:00:00Z', studentCount: 3, showStudentList: false, illustrationKey: null },
    ])
    expect(client.rpc).toHaveBeenCalledWith('fc_classes_list_my_teaching_classes')
  })

  it('reads the picture of a class, and a missing or out-of-set key as null without failing the reply (ADR 0009, C7 ii)', async () => {
    await expect(getClassKey({ ...classRecord, illustration_key: 7 })).resolves.toBe(7)
    await expect(getClassKey(classRecord)).resolves.toBeNull()
    await expect(getClassKey({ ...classRecord, illustration_key: null })).resolves.toBeNull()
    await expect(getClassKey({ ...classRecord, illustration_key: 31 })).resolves.toBeNull()
    await expect(getClassKey({ ...classRecord, illustration_key: 0 })).resolves.toBeNull()
  })

  it('sets the picture of a class through its own RPC, null included', async () => {
    const client = clientReturning({ data: { ...classRecord, illustration_key: 12 }, error: null })
    await expect(setClassIllustration(client, 'c1', 12)).resolves.toMatchObject({ id: 'c1', illustrationKey: 12 })
    expect(client.rpc).toHaveBeenCalledWith('fc_classes_set_class_illustration', { p_class: 'c1', p_illustration_key: 12 })
    await setClassIllustration(client, 'c1', null)
    expect(client.rpc).toHaveBeenCalledWith('fc_classes_set_class_illustration', { p_class: 'c1', p_illustration_key: null })
  })

  it('creates a class and then sets its picture; a refused picture neither undoes nor repeats the create (ST-C-CLASS-NAME-PICTURE-NOT-SAVED, C7 iii)', async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ data: classRecord, error: null }).mockResolvedValueOnce({ data: null, error: { code: '42501', message: 'no' } })
    const result = await createClassWithIllustration({ rpc } as unknown as SupabaseClient, 'TOPIK I', 9)
    expect(result).toMatchObject({ created: { id: 'c1' }, illustrationSaved: false })
    expect(rpc.mock.calls.map(([fn]) => fn)).toEqual(['fc_classes_create_class', 'fc_classes_set_class_illustration'])

    const fine = vi.fn().mockResolvedValueOnce({ data: classRecord, error: null }).mockResolvedValueOnce({ data: { ...classRecord, illustration_key: 9 }, error: null })
    await expect(createClassWithIllustration({ rpc: fine } as unknown as SupabaseClient, 'TOPIK I', 9)).resolves.toMatchObject({ created: { illustrationKey: 9 }, illustrationSaved: true })

    const plain = vi.fn().mockResolvedValue({ data: classRecord, error: null })
    await createClassWithIllustration({ rpc: plain } as unknown as SupabaseClient, 'TOPIK I', null)
    expect(plain).toHaveBeenCalledTimes(1)
  })

  it('renames a class and sends its picture only when it changed; a refused picture is thrown', async () => {
    const client = clientReturning({ data: classRecord, error: null })
    await renameClassWithIllustration(client, 'c1', 'Lớp 2', 4, 4)
    expect(client.rpc).toHaveBeenCalledTimes(1)
    await renameClassWithIllustration(client, 'c1', 'Lớp 2', null, 4)
    expect(client.rpc).toHaveBeenLastCalledWith('fc_classes_set_class_illustration', { p_class: 'c1', p_illustration_key: null })
    const refused = vi.fn().mockResolvedValueOnce({ data: classRecord, error: null }).mockResolvedValueOnce({ data: null, error: { code: '23514', message: 'archived' } })
    await expect(renameClassWithIllustration({ rpc: refused } as unknown as SupabaseClient, 'c1', 'Lớp 2', 5, null)).rejects.toBeInstanceOf(ClassError)
  })

  it('creates and archives a class with the right parameters', async () => {
    const client = clientReturning({ data: { ...classRecord, can_manage: true }, error: null })
    await expect(createClass(client, 'TOPIK I')).resolves.toMatchObject({ id: 'c1', canManage: true })
    expect(client.rpc).toHaveBeenCalledWith('fc_classes_create_class', { p_name: 'TOPIK I' })
    await setClassArchived(client, 'c1', true)
    expect(client.rpc).toHaveBeenCalledWith('fc_classes_set_class_archived', { p_class: 'c1', p_archived: true })
  })

  it('reads members by display name and removes one', async () => {
    const client = clientReturning({ data: [{ user_id: 'u1', display_name: 'Lan', joined_at: '2026-11-14T01:00:00Z' }], error: null })
    await expect(listClassMembers(client, 'c1')).resolves.toEqual([{ userId: 'u1', displayName: 'Lan', joinedAt: '2026-11-14T01:00:00Z' }])
    await removeClassMember(client, 'c1', 'u1')
    expect(client.rpc).toHaveBeenCalledWith('fc_classes_remove_class_member', { p_class: 'c1', p_user: 'u1' })
  })

  it('joins by a trimmed code and lists my classes', async () => {
    const client = clientReturning({ data: { id: 'c1', name: 'TOPIK I', already_member: false }, error: null })
    await expect(joinClassByCode(client, '  abcd2345 ')).resolves.toEqual({ id: 'c1', name: 'TOPIK I', alreadyMember: false })
    expect(client.rpc).toHaveBeenCalledWith('fc_classes_join_class_by_code', { p_code: 'abcd2345' })
    const mine = clientReturning({ data: [{ id: 'c1', name: 'TOPIK I', teacher_name: 'Cô An', joined_at: 'x', archived_at: null }], error: null })
    await expect(listMyClasses(mine)).resolves.toEqual([{ id: 'c1', name: 'TOPIK I', teacherName: 'Cô An', joinedAt: 'x', archivedAt: null, showStudentList: false, illustrationKey: null }])
  })

  it('reads no display name as null', async () => {
    await expect(getMyDisplayName(clientReturning({ data: null, error: null }))).resolves.toBeNull()
    await expect(getMyDisplayName(clientReturning({ data: { display_name: 'Lan' }, error: null }))).resolves.toBe('Lan')
  })

  it('turns refusals into typed errors', async () => {
    const cases: [object, string][] = [
      [{ code: '42501', message: 'not your class' }, 'not-allowed'],
      [{ code: 'P0002', message: 'no class with this code' }, 'no-class'],
      [{ code: '23502', message: 'set a display name before joining a class' }, 'needs-name'],
      [{ code: '23514', message: 'the class is archived' }, 'archived'],
      [{ code: '23514', message: 'a teacher of the class cannot join it as a student' }, 'invalid'],
      [{ code: '08006', message: 'connection' }, 'unknown'],
    ]
    for (const [error, kind] of cases) {
      const failure = joinClassByCode(clientReturning({ data: null, error }), 'X')
      await expect(failure).rejects.toBeInstanceOf(ClassError)
      await expect(failure).rejects.toMatchObject({ kind })
    }
  })

  it('rejects a payload of the wrong shape', async () => {
    await expect(listTeachingClasses(clientReturning({ data: [{ id: 1 }], error: null }))).rejects.toThrow()
  })

  it('tells whether the caller may open the teaching area', async () => {
    const client = clientReturning({ data: [{ scope_kind: 'personal', scope_id: null, capability: 'class.create' }], error: null })
    const capabilities = await listMyCapabilities(client)
    expect(canTeach(capabilities)).toBe(true)
    expect(canTeach([{ scopeKind: 'class', scopeId: 'c1', capability: 'class.members.manage' }])).toBe(true)
    expect(canTeach([])).toBe(false)
  })

  it('reads an organisation scope (BE-020): a teacher who may create classes in an organisation may teach', async () => {
    const client = clientReturning({ data: [{ scope_kind: 'organization', scope_id: 'o1', capability: 'class.create' }], error: null })
    const capabilities = await listMyCapabilities(client)
    expect(capabilities).toEqual([{ scopeKind: 'organization', scopeId: 'o1', capability: 'class.create' }])
    expect(canTeach(capabilities)).toBe(true)
  })

  it('turns the classmates list on and reads it as names only (UI-019)', async () => {
    const turned = { rpc: vi.fn().mockResolvedValue({ data: { id: 'c1', name: 'TOPIK I', join_code: 'ABCD2345', join_code_enabled: true, archived_at: null, created_at: 'x', student_count: 2, show_student_list: true }, error: null }) } as unknown as SupabaseClient
    await expect(setShowStudentList(turned, 'c1', true)).resolves.toMatchObject({ showStudentList: true })
    expect(turned.rpc).toHaveBeenCalledWith('fc_classes_set_class_show_student_list', { p_class: 'c1', p_show: true })
    const roster = { rpc: vi.fn().mockResolvedValue({ data: [{ user_id: 'u1', display_name: 'Lan' }], error: null }) } as unknown as SupabaseClient
    await expect(listClassRoster(roster, 'c1')).resolves.toEqual([{ userId: 'u1', displayName: 'Lan' }])
    const off = { rpc: vi.fn().mockResolvedValue({ data: null, error: { code: '42501', message: 'the class list is not shown' } }) } as unknown as SupabaseClient
    await expect(listClassRoster(off, 'c1')).rejects.toMatchObject({ kind: 'not-allowed' })
  })
})
