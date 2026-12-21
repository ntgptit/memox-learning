import { describe, expect, it } from 'vitest'

import { errorCode } from './error-code'

describe('errorCode', () => {
  it('reads the SQLSTATE a server refusal carries', () => {
    expect(errorCode({ code: '42501', message: 'only the super admin' })).toBe('42501')
  })

  it('is null when the error carries no string code', () => {
    expect(errorCode(new Error('x'))).toBeNull()
    expect(errorCode({ code: 42501 })).toBeNull()
    expect(errorCode(null)).toBeNull()
    expect(errorCode('42501')).toBeNull()
  })
})
