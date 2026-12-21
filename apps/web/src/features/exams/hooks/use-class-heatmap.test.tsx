import type { SupabaseClient } from '@supabase/supabase-js'
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const WEAK_SPOTS = {
  classId: 'c1', versionId: null, attemptCount: 2,
  questions: [
    { versionId: 'v1', ref: 'q2', number: 2, skill: 'listening', attemptCount: 2, wrongCount: 0, blankCount: 0, wrongRate: 0 },
    { versionId: 'v1', ref: 'q1', number: 1, skill: 'listening', attemptCount: 2, wrongCount: 2, blankCount: 0, wrongRate: 1 },
    { versionId: 'v1', ref: 'q3', number: 3, skill: 'reading', attemptCount: 2, wrongCount: 0, blankCount: 1, wrongRate: 0.5 },
  ],
  studentsNeedingHelp: [],
  remediations: [],
}
const current: { client: SupabaseClient | null } = { client: null }

vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => current.client }))

const { useClassHeatmap } = await import('./use-class-heatmap')

type Args = { p_class_id?: string; p_version_id?: string | null }

function fakeClient(answers: Record<string, (args: Args) => { data: unknown; error: unknown } | Promise<{ data: unknown; error: unknown }>>) {
  const rpc = vi.fn((name: string, args: Args = {}) => Promise.resolve(answers[name]?.(args) ?? { data: null, error: { message: 'unexpected' } }))
  current.client = { rpc } as unknown as SupabaseClient
  return rpc
}

describe('useClassHeatmap', () => {
  it('reads the weak spots and derives the cells, the summary and a suggested drill', async () => {
    fakeClient({ fc_exams_get_class_weak_spots: () => ({ data: WEAK_SPOTS, error: null }) })
    const { result } = renderHook(() => useClassHeatmap('c1'))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.cells.map((cell) => `${cell.ref}:${cell.severity}`)).toEqual(['q1:critical', 'q2:solid', 'q3:watch'])
    expect(result.current.summary).toMatchObject({ critical: 1, watch: 1, solid: 1 })
    expect(result.current.suggestion).toEqual({ versionId: 'v1', refs: ['q1', 'q3'] })
  })

  it('assigns a drill for the class and reports a refusal', async () => {
    const rpc = fakeClient({
      fc_exams_get_class_weak_spots: (args) => ({ data: { ...WEAK_SPOTS, classId: args.p_class_id, versionId: args.p_version_id }, error: null }),
      fc_exams_assign_class_remediation: () => ({ data: 'r1', error: null }),
    })
    const { result } = renderHook(() => useClassHeatmap('c2', 'v1'))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    await act(async () => {
      expect(await result.current.assign({ versionId: 'v1', title: 'Fix', questionRefs: ['q1'] })).toBe('r1')
    })
    expect(rpc).toHaveBeenCalledWith('fc_exams_assign_class_remediation', { p_class_id: 'c2', p_version_id: 'v1', p_title: 'Fix', p_question_refs: ['q1'], p_due_at: null })
    await act(async () => {
      expect(await result.current.assign({ versionId: 'v1', title: '', questionRefs: ['q1'] })).toBeNull()
    })
    expect(result.current.failed).toBe(true)
  })

  it('reads nothing without a class', async () => {
    const rpc = fakeClient({})
    const { result } = renderHook(() => useClassHeatmap(null))
    expect(result.current.weakSpots).toBeNull()
    await act(async () => {
      expect(await result.current.assign({ versionId: 'v1', title: 'Fix', questionRefs: ['q1'] })).toBeNull()
    })
    expect(rpc).not.toHaveBeenCalled()
  })

  it('never shows the weak spots of another filter and keeps the class versions while a filter loads', async () => {
    const VERSIONS = [
      { versionId: 'v1', examId: 'x1', examTitle: 'TOPIK I kỳ 91', versionNumber: 1, available: true },
      { versionId: 'v0', examId: 'x1', examTitle: 'TOPIK I kỳ 91', versionNumber: 0, available: false },
    ]
    const later: Array<() => void> = []
    fakeClient({
      fc_exams_get_class_weak_spots: (args) => {
        const answer = { data: { ...WEAK_SPOTS, classId: args.p_class_id, versionId: args.p_version_id ?? null, versions: VERSIONS, questions: args.p_version_id === 'v0' ? [] : WEAK_SPOTS.questions }, error: null }
        if (args.p_version_id !== 'v0') return answer
        return new Promise((done) => later.push(() => done(answer)))
      },
    })
    const { result, rerender } = renderHook(({ version }: { version: string | null }) => useClassHeatmap('c1', version), { initialProps: { version: null as string | null } })
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.versions.map((item) => item.versionId)).toEqual(['v1', 'v0'])
    rerender({ version: 'v0' })
    expect(result.current.weakSpots).toBeNull()
    expect(result.current.status).toBe('loading')
    expect(result.current.versions.map((item) => item.examTitle)).toEqual(['TOPIK I kỳ 91', 'TOPIK I kỳ 91'])
    await act(async () => {
      later.forEach((resolve) => resolve())
    })
    await waitFor(() => expect(result.current.weakSpots?.versionId).toBe('v0'))
    expect(result.current.cells).toEqual([])
    expect(result.current.versions).toHaveLength(2)
  })
})
