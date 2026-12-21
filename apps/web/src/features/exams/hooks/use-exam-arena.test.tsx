import type { SupabaseClient } from '@supabase/supabase-js'
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const ENTRY = {
  id: 'n1', eventId: 'e1', attemptId: 'a1', totalScore: 8, maxScore: 10, durationMs: 1000, publicOptIn: true, displayName: 'Mina',
  joinedAt: '2026-12-20T10:00:00Z', submittedAt: '2026-12-20T11:00:00Z',
}
const EVENT = {
  id: 'e1', examId: 'x1', examTitle: 'TOPIK II', versionId: 'v1', title: 'Sunday arena', startsAt: '2026-12-20T10:00:00Z', endsAt: '2026-12-20T12:00:00Z',
  status: 'live', participantCount: 3, submittedCount: 3, myEntry: ENTRY,
}
const STANDINGS = {
  eventId: 'e1', status: 'live', participantCount: 3, submittedCount: 3, averageScore: 6.7, topScore: 8, maxScore: 10, myEntry: ENTRY, myRank: 1, myPercentile: 100,
  histogram: [], leaderboard: [],
}
const current: { client: SupabaseClient | null } = { client: null }

vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => current.client }))

const { useExamArena } = await import('./use-exam-arena')

function fakeClient(answers: Record<string, () => { data: unknown; error: unknown }>) {
  const rpc = vi.fn((name: string) => Promise.resolve(answers[name]?.() ?? { data: null, error: { message: 'unexpected' } }))
  current.client = { rpc } as unknown as SupabaseClient
  return rpc
}

describe('useExamArena', () => {
  it('loads the events and the standings of the chosen event with its summary and certificate', async () => {
    fakeClient({ fc_exams_list_arena_events: () => ({ data: [EVENT], error: null }), fc_exams_get_arena_standings: () => ({ data: STANDINGS, error: null }) })
    const { result } = renderHook(() => useExamArena('e1'))
    await waitFor(() => expect(result.current.standingsStatus).toBe('ready'))
    await waitFor(() => expect(result.current.event?.id).toBe('e1'))
    expect(result.current.summary).toEqual({ percentile: 100, topPercent: 1, band: 'top1' })
    expect(result.current.certificate).toMatchObject({ holderName: 'Mina', totalScore: 8, rank: 1, participantCount: 3, issuedOn: '2026-12-20' })
  })

  it('reads no standings without an event', async () => {
    const rpc = fakeClient({ fc_exams_list_arena_events: () => ({ data: [], error: null }) })
    const { result } = renderHook(() => useExamArena(null))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.standingsStatus).toBe('idle')
    expect(rpc).not.toHaveBeenCalledWith('fc_exams_get_arena_standings', expect.anything())
    let joined: boolean | undefined
    await act(async () => {
      joined = await result.current.join()
    })
    expect(joined).toBe(false)
  })

  it('joins and submits, then reloads; a refused call is reported', async () => {
    const rpc = fakeClient({
      fc_exams_list_arena_events: () => ({ data: [EVENT], error: null }),
      fc_exams_get_arena_standings: () => ({ data: STANDINGS, error: null }),
      fc_exams_join_arena_event: () => ({ data: { ...ENTRY, status: 'live' }, error: null }),
      fc_exams_submit_arena_entry: () => ({ data: null, error: { code: '22023', message: 'no' } }),
    })
    const { result } = renderHook(() => useExamArena('e1'))
    await waitFor(() => expect(result.current.standingsStatus).toBe('ready'))
    await act(async () => {
      expect(await result.current.join({ publicOptIn: true, displayName: 'Mina' })).toBe(true)
    })
    expect(rpc).toHaveBeenCalledWith('fc_exams_join_arena_event', { p_event_id: 'e1', p_public_opt_in: true, p_display_name: 'Mina' })
    await act(async () => {
      expect(await result.current.submit('a9')).toBeNull()
    })
    expect(result.current.failed).toBe(true)
    expect(result.current.action).toBe('idle')
  })

  it('never shows the standings of the previous event and forgets a failure when the event changes', async () => {
    const later: Array<() => void> = []
    const rpc = vi.fn((name: string, args: { p_event_id?: string } = {}) => {
      if (name === 'fc_exams_list_arena_events') return Promise.resolve({ data: [EVENT, { ...EVENT, id: 'e2', myEntry: null }], error: null })
      if (name === 'fc_exams_submit_arena_entry') return Promise.resolve({ data: null, error: { code: '22023', message: 'arena_closed' } })
      if (args.p_event_id === 'e2') return new Promise((done) => later.push(() => done({ data: { ...STANDINGS, eventId: 'e2', myEntry: null, myRank: null, myPercentile: null }, error: null })))
      return Promise.resolve({ data: STANDINGS, error: null })
    })
    current.client = { rpc } as unknown as SupabaseClient
    const { result, rerender } = renderHook(({ id }: { id: string }) => useExamArena(id), { initialProps: { id: 'e1' } })
    await waitFor(() => expect(result.current.standingsStatus).toBe('ready'))
    await act(async () => {
      await result.current.submit('a1')
    })
    expect(result.current.failed).toBe(true)
    rerender({ id: 'e2' })
    expect(result.current.failed).toBe(false)
    expect(result.current.standings).toBeNull()
    expect(result.current.standingsStatus).toBe('loading')
    await act(async () => {
      later.forEach((resolve) => resolve())
    })
    await waitFor(() => expect(result.current.standings?.eventId).toBe('e2'))
  })
})

