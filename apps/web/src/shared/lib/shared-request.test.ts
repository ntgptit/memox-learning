import { describe, expect, it, vi } from 'vitest'

import { createSharedRequest } from './shared-request'

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('createSharedRequest', () => {
  it('starts one request for callers that ask while it runs, and reuses its answer for a while', async () => {
    let clock = 0
    const share = createSharedRequest<string>(30_000, () => clock)
    const owner = {}
    const start = vi.fn(async () => 'answer')
    const answers = await Promise.all(Array.from({ length: 10 }, () => share(owner, 'u1', start)))
    expect(answers).toEqual(Array.from({ length: 10 }, () => 'answer'))
    expect(start).toHaveBeenCalledTimes(1)
    clock = 29_999
    await share(owner, 'u1', start)
    expect(start).toHaveBeenCalledTimes(1)
    clock = 30_000
    await share(owner, 'u1', start)
    expect(start).toHaveBeenCalledTimes(2)
  })

  it('asks again for another key or another owner', async () => {
    const share = createSharedRequest<string>(30_000, () => 0)
    const owner = {}
    const start = vi.fn(async () => 'answer')
    await share(owner, 'u1', start)
    await share(owner, 'u2', start)
    await share({}, 'u1', start)
    expect(start).toHaveBeenCalledTimes(3)
  })

  it('does not keep a failure: the next call asks again', async () => {
    const share = createSharedRequest<string>(30_000, () => 0)
    const owner = {}
    const start = vi.fn<() => Promise<string>>().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce('answer')
    await expect(share(owner, 'u1', start)).rejects.toThrow('offline')
    await settle()
    await expect(share(owner, 'u1', start)).resolves.toBe('answer')
    expect(start).toHaveBeenCalledTimes(2)
  })
})
