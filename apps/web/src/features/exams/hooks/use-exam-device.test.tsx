import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useExamDevice } from './use-exam-device'

const rpc = vi.fn()
let client: { rpc: typeof rpc } | null = { rpc }
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/lib/device-id', () => ({ getDeviceId: () => 'phone' }))

const claims = () => rpc.mock.calls.filter(([name]) => name === 'fc_exams_claim_device_lease')
const releases = () => rpc.mock.calls.filter(([name]) => name === 'fc_exams_release_device_lease')
const settle = () => act(async () => { await vi.advanceTimersByTimeAsync(0) })

describe('useExamDevice (TPK-CLI-60)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    client = { rpc }
    rpc.mockReset().mockResolvedValue({ data: true, error: null })
  })
  afterEach(() => vi.useRealTimers())

  it('holds the exam with a heartbeat and frees it on leaving', async () => {
    const { result, unmount } = renderHook(() => useExamDevice('a', vi.fn()))
    await settle()
    expect(claims()).toEqual([['fc_exams_claim_device_lease', { p_device_id: 'phone', p_attempt_id: 'a' }]])
    expect(result.current.taken).toBe(false)
    await act(async () => { await vi.advanceTimersByTimeAsync(30_000) })
    expect(claims()).toHaveLength(2)
    unmount()
    await settle()
    expect(releases()).toEqual([['fc_exams_release_device_lease', { p_device_id: 'phone', p_attempt_id: 'a' }]])
    await vi.advanceTimersByTimeAsync(60_000)
    expect(claims()).toHaveLength(2)
  })

  it('reports another device, then hands the attempt back once that device has left', async () => {
    const regained = vi.fn()
    rpc.mockResolvedValue({ data: false, error: null })
    const { result } = renderHook(() => useExamDevice('a', regained))
    await settle()
    expect(result.current.taken).toBe(true)
    await act(async () => { result.current.retry() })
    expect(regained).not.toHaveBeenCalled()
    rpc.mockResolvedValue({ data: true, error: null })
    act(() => result.current.retry())
    expect(result.current.checking).toBe(true)
    await settle()
    expect(result.current).toMatchObject({ taken: false, checking: false })
    expect(regained).toHaveBeenCalledOnce()
  })

  it('lets the learner work when the server cannot be asked, and asks again when the network is back', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'offline' } })
    const { result } = renderHook(() => useExamDevice('a', vi.fn()))
    await settle()
    expect(result.current.taken).toBe(false)
    rpc.mockResolvedValue({ data: false, error: null })
    await act(async () => { window.dispatchEvent(new Event('online')) })
    await settle()
    expect(result.current.taken).toBe(true)
    rpc.mockRejectedValue(new Error('offline'))
    await act(async () => { result.current.retry() })
    await settle()
    expect(result.current).toMatchObject({ taken: true, checking: false })
  })

  it('asks for nothing without a running attempt or a server', async () => {
    renderHook(() => useExamDevice(null, vi.fn()))
    client = null
    renderHook(() => useExamDevice('a', vi.fn()))
    await settle()
    expect(rpc).not.toHaveBeenCalled()
  })

  it('claims a reopened attempt only after its release has arrived', async () => {
    const order: string[] = []
    rpc.mockImplementation(async (name: string) => {
      await new Promise((resolve) => setTimeout(resolve, name.includes('release') ? 50 : 5))
      order.push(name.includes('release') ? 'release' : 'claim')
      return { data: true, error: null }
    })
    const first = renderHook(() => useExamDevice('a', vi.fn()))
    await act(async () => { await vi.advanceTimersByTimeAsync(10) })
    first.unmount()
    renderHook(() => useExamDevice('a', vi.fn()))
    await act(async () => { await vi.advanceTimersByTimeAsync(100) })
    expect(order).toEqual(['claim', 'release', 'claim'])
  })
})
