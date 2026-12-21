import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useAttemptDeadline } from './use-attempt-deadline'

const backend = { extendDeadline: vi.fn(), raiseDeadline: vi.fn() }
vi.mock('./use-exam-backend', () => ({ useExamBackend: () => backend }))

const info = { startedAt: '2026-12-21T08:00:00.000Z', deadlineAt: '2026-12-21T08:40:00.000Z' }

describe('useAttemptDeadline', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    backend.raiseDeadline.mockImplementation(async (_id: string, deadlineAt: string) => deadlineAt)
    backend.extendDeadline.mockResolvedValue('2026-12-21T08:41:30.000Z')
  })

  it('raises the deadline to the end of a longer recording and counts down to what was stored', async () => {
    const { result } = renderHook(() => useAttemptDeadline('a', info))
    act(() => result.current.fitAudio(41 * 60 + 28))
    await waitFor(() => expect(result.current.deadlineAt).toBe('2026-12-21T08:41:28.000Z'))
    expect(backend.raiseDeadline).toHaveBeenCalledWith('a', '2026-12-21T08:41:28.000Z')
    act(() => result.current.fitAudio(41 * 60 + 28))
    expect(backend.raiseDeadline).toHaveBeenCalledTimes(1)
  })

  it('leaves the deadline alone when the recording ends before it', () => {
    const { result } = renderHook(() => useAttemptDeadline('a', info))
    act(() => result.current.fitAudio(30 * 60))
    expect(backend.raiseDeadline).not.toHaveBeenCalled()
    expect(result.current.deadlineAt).toBe(info.deadlineAt)
  })

  it('takes the stored deadline after a pause for audio loading is added', async () => {
    const { result } = renderHook(() => useAttemptDeadline('a', info))
    act(() => result.current.extendBy?.(90_000))
    await waitFor(() => expect(result.current.deadlineAt).toBe('2026-12-21T08:41:30.000Z'))
    expect(backend.extendDeadline).toHaveBeenCalledWith('a', 90_000)
  })
})
