import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { followRequest } from './follow-request'

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined
  let reject: (error: unknown) => void = () => undefined
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return { promise, resolve, reject }
}

function handlers() {
  return { onAnswer: vi.fn(), onFailure: vi.fn(), onSlow: vi.fn() }
}

describe('followRequest', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('gives the answer and never reports slowness when it comes in time', async () => {
    const request = deferred<string>()
    const on = handlers()
    followRequest(request.promise, 3000, on)
    request.resolve('ready')
    await vi.advanceTimersByTimeAsync(5000)
    expect(on.onAnswer).toHaveBeenCalledWith('ready')
    expect(on.onSlow).not.toHaveBeenCalled()
    expect(on.onFailure).not.toHaveBeenCalled()
  })

  it('reports slowness once the wait runs out, then still gives the late answer', async () => {
    const request = deferred<string>()
    const on = handlers()
    followRequest(request.promise, 3000, on)
    await vi.advanceTimersByTimeAsync(3000)
    expect(on.onSlow).toHaveBeenCalledOnce()
    expect(on.onAnswer).not.toHaveBeenCalled()
    request.resolve('late')
    await vi.advanceTimersByTimeAsync(0)
    expect(on.onAnswer).toHaveBeenCalledWith('late')
    expect(on.onFailure).not.toHaveBeenCalled()
  })

  it('gives the failure when the request fails, even after it was slow', async () => {
    const request = deferred<string>()
    const on = handlers()
    followRequest(request.promise, 3000, on)
    await vi.advanceTimersByTimeAsync(3000)
    const error = new Error('offline')
    request.reject(error)
    await vi.advanceTimersByTimeAsync(0)
    expect(on.onFailure).toHaveBeenCalledWith(error)
    expect(on.onAnswer).not.toHaveBeenCalled()
  })

  it('stays silent once stopped', async () => {
    const request = deferred<string>()
    const on = handlers()
    const stop = followRequest(request.promise, 3000, on)
    stop()
    await vi.advanceTimersByTimeAsync(3000)
    request.resolve('ignored')
    await vi.advanceTimersByTimeAsync(0)
    expect(on.onSlow).not.toHaveBeenCalled()
    expect(on.onAnswer).not.toHaveBeenCalled()
  })
})
