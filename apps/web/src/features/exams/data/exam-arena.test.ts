import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { ArenaInputError, getArenaStandings, joinArenaEvent, listArenaEvents, submitArenaEntry } from './exam-arena'

const ENTRY = {
  id: 'n1', eventId: 'e1', attemptId: null, totalScore: null, maxScore: null, durationMs: null, publicOptIn: false, displayName: '',
  joinedAt: '2026-12-20T10:00:00Z', submittedAt: null,
}
const EVENT = {
  id: 'e1', examId: 'x1', examTitle: 'TOPIK II', versionId: 'v1', title: 'Sunday arena', startsAt: '2026-12-20T10:00:00Z', endsAt: '2026-12-20T12:00:00Z',
  status: 'live', participantCount: 3, submittedCount: 1, myEntry: null,
}
const STANDINGS = {
  eventId: 'e1', status: 'live', participantCount: 3, submittedCount: 3, averageScore: 6.7, topScore: 8, maxScore: 10, myEntry: ENTRY, myRank: 3, myPercentile: 33.3,
  histogram: [{ from: 0, to: 1, count: 0 }],
  leaderboard: [{ rank: 1, displayName: null, totalScore: 8, maxScore: 10, durationMs: 1000, isMe: false }],
}

function clientAnswering(answer: { data: unknown; error: unknown }) {
  const rpc = vi.fn(() => Promise.resolve(answer))
  return { client: { rpc } as unknown as SupabaseClient, rpc }
}

describe('the live mock arena client', () => {
  it('lists the events', async () => {
    const { client, rpc } = clientAnswering({ data: [EVENT], error: null })
    await expect(listArenaEvents(client)).resolves.toEqual([EVENT])
    expect(rpc).toHaveBeenCalledWith('fc_exams_list_arena_events')
  })

  it('joins anonymously unless the learner opts in, and never sends a name when anonymous', async () => {
    const { client, rpc } = clientAnswering({ data: { ...ENTRY, status: 'live' }, error: null })
    await joinArenaEvent(client, 'e1', { displayName: 'Mina' })
    expect(rpc).toHaveBeenLastCalledWith('fc_exams_join_arena_event', { p_event_id: 'e1', p_public_opt_in: false, p_display_name: '' })
    await joinArenaEvent(client, 'e1', { publicOptIn: true, displayName: '  Mina ' })
    expect(rpc).toHaveBeenLastCalledWith('fc_exams_join_arena_event', { p_event_id: 'e1', p_public_opt_in: true, p_display_name: 'Mina' })
  })

  it('refuses a too long name before calling the server', async () => {
    const { client, rpc } = clientAnswering({ data: null, error: null })
    await expect(joinArenaEvent(client, 'e1', { publicOptIn: true, displayName: 'x'.repeat(61) })).rejects.toBeInstanceOf(ArenaInputError)
    expect(rpc).not.toHaveBeenCalled()
  })

  it('submits an attempt and reads the standings', async () => {
    const submitted = clientAnswering({ data: { entry: { ...ENTRY, attemptId: 'a1', totalScore: 8, maxScore: 10, submittedAt: '2026-12-20T11:00:00Z' }, rank: 1, percentile: 100 }, error: null })
    await expect(submitArenaEntry(submitted.client, 'e1', 'a1')).resolves.toMatchObject({ rank: 1, percentile: 100 })
    expect(submitted.rpc).toHaveBeenCalledWith('fc_exams_submit_arena_entry', { p_event_id: 'e1', p_attempt_id: 'a1' })
    const standings = clientAnswering({ data: STANDINGS, error: null })
    await expect(getArenaStandings(standings.client, 'e1')).resolves.toEqual(STANDINGS)
    expect(standings.rpc).toHaveBeenCalledWith('fc_exams_get_arena_standings', { p_event_id: 'e1' })
  })

  it('passes the server error on', async () => {
    const failure = { code: '55000', message: 'the arena event is closed' }
    await expect(joinArenaEvent(clientAnswering({ data: null, error: failure }).client, 'e1')).rejects.toBe(failure)
  })
})
