import type { SupabaseClient } from '@supabase/supabase-js'
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

const QUOTA = { isPremium: false, coachWeeklyLimit: 3, writingWeeklyLimit: 1, coachUsed: 1, writingUsed: 0, coachRemaining: 2, writingRemaining: 1 }
const PAYLOAD = { whyWrong: 'w', keyClue: 'k', studyTip: 't', vocabulary: [] }
const current: { client: SupabaseClient | null } = { client: null }

vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => current.client }))

const { useExamCoach } = await import('./use-exam-coach')

function fakeClient(invoke: (body: Record<string, unknown>) => unknown) {
  const rpc = vi.fn(() => Promise.resolve({ data: QUOTA, error: null }))
  const invokeFn = vi.fn((_name: string, options: { body: Record<string, unknown> }) => Promise.resolve(invoke(options.body)))
  current.client = { rpc, functions: { invoke: invokeFn } } as unknown as SupabaseClient
  return { rpc, invokeFn }
}

describe('useExamCoach', () => {
  it('loads the quota, explains a question and takes the quota of the answer', async () => {
    const { invokeFn } = fakeClient(() => ({ data: { source: 'model', payload: PAYLOAD, quota: { ...QUOTA, coachUsed: 2, coachRemaining: 1 } }, error: null }))
    const { result } = renderHook(() => useExamCoach('a1', 'ko'))
    await waitFor(() => expect(result.current.quotaStatus).toBe('ready'))
    expect(result.current.quota?.coachRemaining).toBe(2)
    expect(result.current.entryOf('q3')).toEqual({ status: 'idle' })
    await act(async () => {
      await result.current.explain('q3')
    })
    expect(invokeFn).toHaveBeenCalledWith('exam-coach', { body: { action: 'explain', attemptId: 'a1', questionRef: 'q3', locale: 'ko' } })
    expect(result.current.entryOf('q3')).toMatchObject({ status: 'ready', explanation: { source: 'model', payload: PAYLOAD } })
    expect(result.current.quota?.coachRemaining).toBe(1)
    expect(result.current.canAsk).toBe(true)
  })

  it('keeps the error code of a refused question', async () => {
    fakeClient(() => ({ data: null, error: { context: new Response(JSON.stringify({ error: { code: 'not_revealed', message: 'no' } }), { status: 403 }) } }))
    const { result } = renderHook(() => useExamCoach('a2', 'vi'))
    await act(async () => {
      await result.current.explain('q1')
    })
    expect(result.current.entryOf('q1')).toEqual({ status: 'error', code: 'not_revealed' })
  })

  it('does nothing without an attempt', async () => {
    const { invokeFn, rpc } = fakeClient(() => ({ data: null, error: null }))
    const { result } = renderHook(() => useExamCoach(null, 'en'))
    let entry: unknown
    await act(async () => {
      entry = await result.current.explain('q1')
    })
    expect(entry).toEqual({ status: 'error', code: 'unreachable' })
    expect(invokeFn).not.toHaveBeenCalled()
    expect(rpc).not.toHaveBeenCalled()
  })

  it('refreshes the quota when the week is used up and lets the learner ask again later', async () => {
    let spent = false
    const { rpc, invokeFn } = fakeClient(() =>
      spent
        ? { data: { source: 'model', payload: PAYLOAD, quota: QUOTA }, error: null }
        : { data: null, error: { context: new Response(JSON.stringify({ error: { code: 'quota_exceeded', message: 'used up' } }), { status: 429 }) } },
    )
    rpc.mockImplementation(() => Promise.resolve({ data: { ...QUOTA, coachUsed: 3, coachRemaining: spent ? 2 : 0 }, error: null }))
    const { result } = renderHook(() => useExamCoach('a3', 'en'))
    await waitFor(() => expect(result.current.quotaStatus).toBe('ready'))
    const calls = rpc.mock.calls.length
    await act(async () => {
      await result.current.explain('q1')
    })
    expect(result.current.entryOf('q1')).toEqual({ status: 'error', code: 'quota_exceeded' })
    await waitFor(() => expect(rpc.mock.calls.length).toBeGreaterThan(calls))
    await waitFor(() => expect(result.current.quota?.coachRemaining).toBe(0))
    expect(result.current.canAsk).toBe(false)
    spent = true
    await act(async () => {
      await result.current.explain('q1')
    })
    expect(invokeFn).toHaveBeenCalledTimes(2)
    expect(result.current.entryOf('q1')).toMatchObject({ status: 'ready' })
  })

  it('ignores a late answer asked before the locale changed', async () => {
    let release: (value: unknown) => void = () => undefined
    fakeClient(() => new Promise((done) => {
      release = done
    }))
    const { result, rerender } = renderHook(({ locale }: { locale: 'vi' | 'en' }) => useExamCoach('a4', locale), { initialProps: { locale: 'vi' as 'vi' | 'en' } })
    await waitFor(() => expect(result.current.quotaStatus).toBe('ready'))
    let asking: Promise<unknown> = Promise.resolve()
    act(() => {
      asking = result.current.explain('q2')
    })
    rerender({ locale: 'en' })
    await act(async () => {
      release({ data: { source: 'model', payload: PAYLOAD, quota: { ...QUOTA, coachRemaining: 1 } }, error: null })
      await asking
    })
    expect(result.current.entryOf('q2')).toEqual({ status: 'idle' })
    expect(result.current.quota?.coachRemaining).toBe(QUOTA.coachRemaining)
  })
})

