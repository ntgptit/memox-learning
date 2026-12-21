import { describe, expect, it } from 'vitest'

import { DomainError } from './errors'
import { err, ok } from './result'

class SampleError extends DomainError {
  readonly code = 'sample.failed'
}

describe('DomainError', () => {
  it('keeps a stable code and the subclass name', () => {
    const error = new SampleError('details for logs')
    expect(error.code).toBe('sample.failed')
    expect(error.name).toBe('SampleError')
    expect(error).toBeInstanceOf(DomainError)
  })
})

describe('Result helpers', () => {
  it('builds both branches', () => {
    expect(ok(3)).toEqual({ ok: true, value: 3 })
    expect(err(['bad'])).toEqual({ ok: false, error: ['bad'] })
  })
})
