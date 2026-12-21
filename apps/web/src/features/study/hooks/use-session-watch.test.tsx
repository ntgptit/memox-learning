// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { NewLearningState } from '../domain/session-state'
import type { SessionStamp } from '../data/study-session-repository'
import { createNewLearningState } from '../domain/session-state'
import { useSessionWatch } from './use-session-watch'

const state = (position = 0): NewLearningState => ({ ...createNewLearningState('11111111-1111-4111-8111-111111111111', ['33333333-3333-4333-8333-333333333331', '33333333-3333-4333-8333-333333333332', '33333333-3333-4333-8333-333333333333']), position })

function feed() {
  const queue: (SessionStamp | null)[] = []
  let wake: () => void = () => undefined
  const repository = {
    async *watchStamp(_id: string, signal?: AbortSignal) {
      while (signal?.aborted !== true) {
        while (queue.length > 0) yield queue.shift()!
        await new Promise<void>((resolve) => (wake = resolve))
      }
    },
  }
  return {
    repository,
    push: async (stamp: SessionStamp | null) => {
      queue.push(stamp)
      await act(async () => {
        wake()
        await new Promise((resolve) => setTimeout(resolve, 0))
      })
    },
  }
}
const row = (revision: number, snapshot: NewLearningState, status: SessionStamp['status'] = 'active'): SessionStamp => ({ revision, status, state: snapshot })

describe('useSessionWatch (AC-M9..M12)', () => {
  it('ignores the echo of its own row and of its own saves', async () => {
    const { repository, push } = feed()
    const { result } = renderHook(() => useSessionWatch())
    act(() => result.current.start(repository, 's', { revision: 3, state: state(0) }))
    await push(row(3, state(0)))
    const saver = result.current.track({ save: vi.fn().mockResolvedValue(4), complete: vi.fn() })
    await act(() => saver.save('s', state(1)))
    await push(row(4, state(1)))
    expect(result.current.change).toBeNull()
  })

  it('waits for a running save: its echo may come before the save returns its revision', async () => {
    const { repository, push } = feed()
    const { result } = renderHook(() => useSessionWatch())
    act(() => result.current.start(repository, 's', { revision: 3, state: state(0) }))
    let finish: (revision: number) => void = () => undefined
    const saver = result.current.track({ save: vi.fn((_id: string, _state: NewLearningState) => new Promise<number>((resolve) => (finish = resolve))), complete: vi.fn() })
    let saving: Promise<number> = Promise.resolve(0)
    act(() => {
      saving = saver.save('s', state(1))
    })
    await push(row(4, state(1)))
    expect(result.current.change).toBeNull()
    await act(async () => {
      finish(4)
      await saving
    })
    expect(result.current.change).toBeNull()
  })

  it('warns when another device saved: a higher revision, or the same revision with another snapshot', async () => {
    const higher = feed()
    const a = renderHook(() => useSessionWatch())
    act(() => a.result.current.start(higher.repository, 's', { revision: 3, state: state(0) }))
    await higher.push(row(5, state(2)))
    expect(a.result.current.change).toBe('foreign')

    const same = feed()
    const b = renderHook(() => useSessionWatch())
    act(() => b.result.current.start(same.repository, 's', { revision: 3, state: state(0) }))
    await same.push(row(3, state(2)))
    expect(b.result.current.change).toBe('foreign')
  })

  it('says finished when the row is completed or gone, but not for a completion written here', async () => {
    const gone = feed()
    const a = renderHook(() => useSessionWatch())
    act(() => a.result.current.start(gone.repository, 's', { revision: 3, state: state(0) }))
    await gone.push(null)
    expect(a.result.current.change).toBe('finished')

    const done = feed()
    const b = renderHook(() => useSessionWatch())
    act(() => b.result.current.start(done.repository, 's', { revision: 3, state: state(0) }))
    const saver = b.result.current.track({ save: vi.fn(), complete: vi.fn().mockResolvedValue(4) })
    await act(() => saver.complete('s', state(2)))
    await done.push(row(4, state(2), 'completed'))
    expect(b.result.current.change).toBeNull()
  })

  it('"keep here" takes the row as the new own stamp: only a later change warns again', async () => {
    const { repository, push } = feed()
    const { result } = renderHook(() => useSessionWatch())
    act(() => result.current.start(repository, 's', { revision: 3, state: state(0) }))
    await push(row(5, state(2)))
    expect(result.current.change).toBe('foreign')
    act(() => result.current.keepHere())
    expect(result.current.change).toBeNull()
    await push(row(5, state(2)))
    expect(result.current.change).toBeNull()
    await push(row(7, state(3)))
    expect(result.current.change).toBe('foreign')
  })
})
