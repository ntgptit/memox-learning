import { describe, expect, it, vi } from 'vitest'

import { createStaleBuildSignal, isMissingFunctionAnswer, watchForStaleBuild } from './stale-build'

const missing = () => new Response(JSON.stringify({ code: 'PGRST202', message: 'Could not find the function public.exam_old in the schema cache' }), { status: 404, headers: { 'Content-Type': 'application/json' } })

describe('isMissingFunctionAnswer', () => {
  it('is a 404 PGRST202 answer to an RPC', async () => {
    expect(await isMissingFunctionAnswer('https://x.supabase.co/rest/v1/rpc/exam_old', missing())).toBe(true)
  })

  it('is not another refusal, another path, or a body without the code', async () => {
    const refused = new Response(JSON.stringify({ code: '42501' }), { status: 403 })
    expect(await isMissingFunctionAnswer('https://x.supabase.co/rest/v1/rpc/exam_old', refused)).toBe(false)
    expect(await isMissingFunctionAnswer('https://x.supabase.co/rest/v1/decks', missing())).toBe(false)
    expect(await isMissingFunctionAnswer('https://x.supabase.co/rest/v1/rpc/exam_old', new Response('not json', { status: 404 }))).toBe(false)
  })
})

describe('watchForStaleBuild', () => {
  it('raises the signal once the server has no such function, and still hands the answer to the caller', async () => {
    const signal = createStaleBuildSignal()
    const listener = vi.fn()
    signal.subscribe(listener)
    const fetchImpl = watchForStaleBuild(vi.fn(async () => missing()), signal)

    const response = await fetchImpl('https://x.supabase.co/rest/v1/rpc/exam_old', { method: 'POST' })

    expect(response.status).toBe(404)
    expect(await response.json()).toMatchObject({ code: 'PGRST202' })
    expect(signal.isStale()).toBe(true)
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('leaves the signal down for every other answer', async () => {
    const signal = createStaleBuildSignal()
    const fetchImpl = watchForStaleBuild(vi.fn(async () => new Response('[]', { status: 200 })), signal)
    await fetchImpl(new Request('https://x.supabase.co/rest/v1/rpc/fc_exams_list_frames', { method: 'POST' }))
    expect(signal.isStale()).toBe(false)
  })
})
