import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import {
  createClassAssignment,
  decidePendingAttempt,
  listAssignmentResults,
  listClassAssignments,
  listMyAssignments,
  registerAssignmentAttempt,
  revokeClassAssignment,
  setAssignmentGradingPolicy,
  setAssignmentTargets,
} from './assignment-rpc'
import { ClassError } from './class-rpc'

const clientReturning = (result: { data: unknown; error: unknown }) => ({ rpc: vi.fn().mockResolvedValue(result) }) as unknown as SupabaseClient

const teacherRecord = {
  id: 'a1',
  class_id: 'c1',
  version_id: 'v1',
  exam_id: 'e1',
  exam_title: 'TOPIK I số 1',
  title: 'TOPIK I số 1',
  version: 2,
  version_unpublished_at: null,
  mode: 'practice',
  scope: 'class',
  opens_at: null,
  due_at: '2026-11-20T00:00:00Z',
  max_attempts: null,
  grading_policy: 'highest',
  grading_policy_changed_at: null,
  created_by: 't1',
  created_at: '2026-11-14T00:00:00Z',
  revoked_at: null,
  status: 'open',
}

const assignment = {
  id: 'a1',
  classId: 'c1',
  versionId: 'v1',
  examId: 'e1',
  examTitle: 'TOPIK I số 1',
  mode: 'practice',
  scope: 'class',
  targetUserIds: [],
  opensAt: null,
  dueAt: '2026-11-20T00:00:00Z',
  maxAttempts: null,
  gradingPolicy: 'highest',
  status: 'open',
  createdAt: '2026-11-14T00:00:00Z',
  revokedAt: null,
  gradingPolicyChangedAt: null,
  versionUnpublishedAt: null,
  assignedCount: 0,
  doneCount: 0,
  pendingCount: 0,
}

describe('assignment rpc data', () => {
  it('creates an assignment sending only the settings the teacher chose', async () => {
    const client = clientReturning({ data: teacherRecord, error: null })
    await expect(createClassAssignment(client, 'c1', 'v1', 'mock', { dueAt: '2026-11-20T00:00:00Z', maxAttempts: null })).resolves.toEqual(assignment)
    expect(client.rpc).toHaveBeenCalledWith('fc_classes_create_class_assignment', {
      p_class: 'c1',
      p_version: 'v1',
      p_mode: 'mock',
      p_settings: { due_at: '2026-11-20T00:00:00Z', max_attempts: null },
    })
  })

  it('gives an assignment to some learners and changes them later (UI-021)', async () => {
    const client = clientReturning({ data: { ...teacherRecord, scope: 'targets', target_user_ids: ['u1', 'u2'] }, error: null })
    await expect(createClassAssignment(client, 'c1', 'v1', 'practice', { targets: ['u1', 'u2'] })).resolves.toMatchObject({ scope: 'targets', targetUserIds: ['u1', 'u2'] })
    expect(client.rpc).toHaveBeenCalledWith('fc_classes_create_class_assignment', { p_class: 'c1', p_version: 'v1', p_mode: 'practice', p_settings: { scope: 'targets', targets: ['u1', 'u2'] } })
    await setAssignmentTargets(client, 'a1', ['u2'])
    expect(client.rpc).toHaveBeenCalledWith('fc_classes_set_class_assignment_targets', { p_assignment: 'a1', p_users: ['u2'] })
  })

  it('lists, revokes and changes the grading policy of a class assignment', async () => {
    const client = clientReturning({ data: [teacherRecord], error: null })
    await expect(listClassAssignments(client, 'c1')).resolves.toEqual([assignment])
    expect(client.rpc).toHaveBeenCalledWith('fc_classes_list_class_assignments', { p_class: 'c1' })

    const single = clientReturning({ data: { ...teacherRecord, revoked_at: '2026-11-15T00:00:00Z', status: 'revoked' }, error: null })
    await expect(revokeClassAssignment(single, 'a1')).resolves.toMatchObject({ revokedAt: '2026-11-15T00:00:00Z', status: 'revoked' })
    expect(single.rpc).toHaveBeenCalledWith('fc_classes_revoke_class_assignment', { p_assignment: 'a1' })
    await setAssignmentGradingPolicy(single, 'a1', 'latest')
    expect(single.rpc).toHaveBeenCalledWith('fc_classes_set_assignment_grading_policy', { p_assignment: 'a1', p_policy: 'latest' })
  })

  it('lists the learner assignments with their class', async () => {
    const { created_at: _created, revoked_at: _revoked, ...rest } = teacherRecord
    const client = clientReturning({ data: [{ ...rest, class_name: 'Lớp tối' }], error: null })
    await expect(listMyAssignments(client)).resolves.toEqual([
      { id: 'a1', classId: 'c1', versionId: 'v1', examId: 'e1', examTitle: 'TOPIK I số 1', mode: 'practice', opensAt: null, dueAt: '2026-11-20T00:00:00Z', maxAttempts: null, gradingPolicy: 'highest', status: 'open', className: 'Lớp tối', countedAttempts: 0, attemptsLeft: null, score: null },
    ])
    expect(client.rpc).toHaveBeenCalledWith('fc_classes_list_my_assignments')
  })

  it('reads the progress of each assignment and the learner attempts left and score', async () => {
    const teacher = clientReturning({ data: [{ ...teacherRecord, assigned_count: 18, done_count: '12', pending_count: 2 }], error: null })
    await expect(listClassAssignments(teacher, 'c1')).resolves.toMatchObject([{ assignedCount: 18, doneCount: 12, pendingCount: 2 }])
    const { created_at: _created, revoked_at: _revoked, ...rest } = teacherRecord
    const learner = clientReturning({
      data: [{ ...rest, max_attempts: 3, class_name: 'Lớp tối', counted_attempts: 1, attempts_left: 2, score: { attempt_id: 'x1', total_score: 78, max_score: 100, level: null, skill: 'reading' } }],
      error: null,
    })
    await expect(listMyAssignments(learner)).resolves.toMatchObject([{ countedAttempts: 1, attemptsLeft: 2, score: { attemptId: 'x1', totalScore: 78 } }])
  })

  it('reads the results with counts as numbers and the chosen score', async () => {
    const attempt = { id: 'x1', assignment_status: 'counted', assignment_note: null, status: 'submitted', skill: null, received_at: '2026-11-15T00:00:00Z', submitted_at: '2026-11-15T00:00:00Z', late: false, total_score: 90, max_score: 100, level: 2 }
    const client = clientReturning({
      data: {
        assignment: teacherRecord,
        learners: [
          { user_id: 'u1', display_name: 'Lan', in_class: false, status: 'done', score: { attempt_id: 'x1', total_score: 90, max_score: 100, level: 2, skill: null, late: false }, counted_count: '1', pending_count: '0', attempts: [attempt] },
          { user_id: 'u2', display_name: null, in_class: true, status: 'not_started', score: null, counted_count: 0, pending_count: 0, attempts: [] },
        ],
      },
      error: null,
    })
    const results = await listAssignmentResults(client, 'a1')
    expect(client.rpc).toHaveBeenCalledWith('fc_classes_list_assignment_results', { p_assignment: 'a1' })
    expect(results.assignment).toEqual(assignment)
    expect(results.learners[0]).toMatchObject({ userId: 'u1', inClass: false, countedCount: 1, score: { attemptId: 'x1', totalScore: 90 }, attempts: [{ id: 'x1', outcome: 'counted' }] })
    expect(results.learners[1]).toMatchObject({ userId: 'u2', displayName: null, score: null, countedCount: 0 })
  })

  it('registers an attempt and decides a pending one', async () => {
    const client = clientReturning({ data: { attempt_id: 'x1', assignment_id: 'a1', registered_at: '2026-11-15T00:00:00Z', note: null }, error: null })
    await expect(registerAssignmentAttempt(client, 'x1', 'a1')).resolves.toEqual({ registeredAt: '2026-11-15T00:00:00Z', note: null })
    expect(client.rpc).toHaveBeenCalledWith('fc_classes_register_assignment_attempt', { p_attempt: 'x1', p_assignment: 'a1' })

    const decided = clientReturning({ data: { id: 'x1', assignment_id: 'a1', user_id: 'u1', assignment_status: 'personal', assignment_note: 'no_attempts_left', verified_by: 't1', verified_at: 'now', verification_note: null }, error: null })
    await expect(decidePendingAttempt(decided, 'x1', 'count')).resolves.toEqual({ outcome: 'personal', note: 'no_attempts_left' })
    expect(decided.rpc).toHaveBeenCalledWith('fc_exams_decide_pending_attempt', { p_attempt: 'x1', p_decision: 'count', p_note: null })
  })

  it('turns refusals into typed errors', async () => {
    const otherClass = clientReturning({ data: null, error: { code: '42501', message: 'not your class' } })
    await expect(listAssignmentResults(otherClass, 'a1')).rejects.toMatchObject({ kind: 'not-allowed' })
    const archived = clientReturning({ data: null, error: { code: '23514', message: 'the class is archived' } })
    await expect(revokeClassAssignment(archived, 'a1')).rejects.toMatchObject({ kind: 'archived' })
    const badDecision = clientReturning({ data: null, error: { code: '22023', message: 'unknown decision' } })
    await expect(decidePendingAttempt(badDecision, 'x1', 'count')).rejects.toBeInstanceOf(ClassError)
    await expect(decidePendingAttempt(badDecision, 'x1', 'count')).rejects.toMatchObject({ kind: 'invalid' })
    const unknown = clientReturning({ data: null, error: { code: 'P0002', message: 'no assignment' } })
    await expect(registerAssignmentAttempt(unknown, 'x1', 'zz')).rejects.toMatchObject({ kind: 'no-class' })
  })

  it('rejects a reply that does not match the shape', async () => {
    const client = clientReturning({ data: [{ id: 'a1' }], error: null })
    await expect(listClassAssignments(client, 'c1')).rejects.toThrow()
  })
})
