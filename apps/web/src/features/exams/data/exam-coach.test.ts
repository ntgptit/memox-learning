import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { coachHasRoom, CoachRequestError, fetchCoachQuota, requestCoachExplanation, writingFeedbackHasRoom, type CoachQuota } from './exam-coach'

const QUOTA: CoachQuota = { isPremium: false, coachWeeklyLimit: 3, writingWeeklyLimit: 1, coachUsed: 1, writingUsed: 1, coachRemaining: 2, writingRemaining: 0 }
const EXPLANATION = { source: 'model', payload: { whyWrong: 'w', keyClue: 'k', studyTip: 't', vocabulary: [{ term: '버스', meaning: 'bus' }] }, quota: QUOTA }

function clientWith({ invoke, rpc }: { invoke?: unknown; rpc?: unknown }) {
  const invokeFn = vi.fn(() => Promise.resolve(invoke))
  const rpcFn = vi.fn(() => Promise.resolve(rpc))
  return { client: { functions: { invoke: invokeFn }, rpc: rpcFn } as unknown as SupabaseClient, invokeFn, rpcFn }
}

describe('the exam coach client', () => {
  it('asks the exam-coach function to explain a question and parses its answer', async () => {
    const { client, invokeFn } = clientWith({ invoke: { data: EXPLANATION, error: null } })
    await expect(requestCoachExplanation(client, { attemptId: 'a1', questionRef: 'q3', locale: 'vi' })).resolves.toEqual(EXPLANATION)
    expect(invokeFn).toHaveBeenCalledWith('exam-coach', { body: { action: 'explain', attemptId: 'a1', questionRef: 'q3', locale: 'vi' } })
  })

  it('turns the function error body into a typed error, and a network failure into unreachable', async () => {
    const context = new Response(JSON.stringify({ error: { code: 'quota_exceeded', message: 'used up' } }), { status: 429 })
    const spent = clientWith({ invoke: { data: null, error: { context } } })
    await expect(requestCoachExplanation(spent.client, { attemptId: 'a1', questionRef: 'q3', locale: 'en' })).rejects.toMatchObject({ code: 'quota_exceeded', message: 'used up' })
    const offline = clientWith({ invoke: { data: null, error: new Error('fetch failed') } })
    const failure = await requestCoachExplanation(offline.client, { attemptId: 'a1', questionRef: 'q3', locale: 'en' }).catch((error: unknown) => error)
    expect(failure).toBeInstanceOf(CoachRequestError)
    expect(failure).toMatchObject({ code: 'unreachable' })
  })

  it('reads the weekly quota through the RPC and tells whether there is room left', async () => {
    const { client, rpcFn } = clientWith({ rpc: { data: QUOTA, error: null } })
    await expect(fetchCoachQuota(client)).resolves.toEqual(QUOTA)
    expect(rpcFn).toHaveBeenCalledWith('fc_exams_get_coach_quota')
    expect(coachHasRoom(QUOTA)).toBe(true)
    expect(writingFeedbackHasRoom(QUOTA)).toBe(false)
    expect(writingFeedbackHasRoom({ ...QUOTA, isPremium: true })).toBe(true)
    expect(coachHasRoom({ ...QUOTA, coachRemaining: 0 })).toBe(false)
  })
})
