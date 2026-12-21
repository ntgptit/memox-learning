import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { assignClassRemediation, getClassWeakSpots, listMyRemediations, RemediationInputError } from './exam-class-heatmap'

const DRILL = {
  id: 'r1', classId: 'c1', versionId: 'v1', examId: 'x1', examTitle: 'TOPIK II', title: 'Listening fix', questionRefs: ['q3', 'q1'],
  questions: [{ ref: 'q3', number: 3, skill: 'reading' }, { ref: 'q1', number: 1, skill: 'listening' }], dueAt: null, createdBy: 't1', createdAt: '2026-12-16T00:00:00Z',
}
const WEAK_SPOTS = {
  classId: 'c1', versionId: null, attemptCount: 2,
  questions: [{ versionId: 'v1', ref: 'q1', number: 1, skill: 'listening', attemptCount: 2, wrongCount: 2, blankCount: 0, wrongRate: 1 }],
  studentsNeedingHelp: [{ userId: 'u1', displayName: null, attemptCount: 1, averagePercent: 20, weakestSkill: 'reading' }],
  remediations: [DRILL],
}

function clientAnswering(answer: { data: unknown; error: unknown }) {
  const rpc = vi.fn(() => Promise.resolve(answer))
  return { client: { rpc } as unknown as SupabaseClient, rpc }
}

describe('the class weak-spot client', () => {
  it('reads the weak spots of a class, optionally of one version', async () => {
    const { client, rpc } = clientAnswering({ data: WEAK_SPOTS, error: null })
    await expect(getClassWeakSpots(client, 'c1')).resolves.toEqual({ ...WEAK_SPOTS, versions: [] })
    expect(rpc).toHaveBeenCalledWith('fc_exams_get_class_weak_spots', { p_class_id: 'c1', p_version_id: null })
    await getClassWeakSpots(client, 'c1', 'v1')
    expect(rpc).toHaveBeenLastCalledWith('fc_exams_get_class_weak_spots', { p_class_id: 'c1', p_version_id: 'v1' })
  })

  it('reads the exam versions of the class with their titles', async () => {
    const versions = [{ versionId: 'v1', examId: 'x1', examTitle: 'TOPIK II', versionNumber: 2, available: false }]
    const { client } = clientAnswering({ data: { ...WEAK_SPOTS, versions }, error: null })
    await expect(getClassWeakSpots(client, 'c1')).resolves.toMatchObject({ versions })
    const broken = clientAnswering({ data: { ...WEAK_SPOTS, versions: [{ versionId: 'v1' }] }, error: null })
    await expect(getClassWeakSpots(broken.client, 'c1')).rejects.toThrow()
  })

  it('sets a drill with a trimmed title and each question once', async () => {
    const { client, rpc } = clientAnswering({ data: 'r1', error: null })
    await expect(assignClassRemediation(client, { classId: 'c1', versionId: 'v1', title: ' Fix ', questionRefs: ['q3', 'q1', 'q3'] })).resolves.toBe('r1')
    expect(rpc).toHaveBeenCalledWith('fc_exams_assign_class_remediation', { p_class_id: 'c1', p_version_id: 'v1', p_title: 'Fix', p_question_refs: ['q3', 'q1'], p_due_at: null })
  })

  it('refuses a bad drill before calling the server', async () => {
    const { client, rpc } = clientAnswering({ data: 'r1', error: null })
    await expect(assignClassRemediation(client, { classId: 'c1', versionId: 'v1', title: '  ', questionRefs: ['q1'] })).rejects.toBeInstanceOf(RemediationInputError)
    await expect(assignClassRemediation(client, { classId: 'c1', versionId: 'v1', title: 'x'.repeat(161), questionRefs: ['q1'] })).rejects.toBeInstanceOf(RemediationInputError)
    await expect(assignClassRemediation(client, { classId: 'c1', versionId: 'v1', title: 'Fix', questionRefs: [] })).rejects.toBeInstanceOf(RemediationInputError)
    const many = Array.from({ length: 51 }, (_, index) => `q${index + 1}`)
    await expect(assignClassRemediation(client, { classId: 'c1', versionId: 'v1', title: 'Fix', questionRefs: many })).rejects.toBeInstanceOf(RemediationInputError)
    expect(rpc).not.toHaveBeenCalled()
  })

  it('lists my drills and passes the server error on', async () => {
    const mine = clientAnswering({ data: [{ ...DRILL, className: 'Lớp A' }], error: null })
    await expect(listMyRemediations(mine.client)).resolves.toEqual([{ ...DRILL, className: 'Lớp A' }])
    expect(mine.rpc).toHaveBeenCalledWith('fc_exams_list_my_remediations')
    const failure = { code: '42501', message: 'not your class' }
    await expect(getClassWeakSpots(clientAnswering({ data: null, error: failure }).client, 'c1')).rejects.toBe(failure)
  })
})
