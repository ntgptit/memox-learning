import { describe, expect, it } from 'vitest'

import { redact } from './redact'

describe('redact', () => {
  it('masks JWTs, bearer values, secret parameters and e-mail addresses', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dBjftJeZ4CVPmB92K27uhbUJU1p1r_wW1gFWFOEjXk'
    expect(redact(`token ${jwt} refused`)).toBe('token [jwt] refused')
    expect(redact('Authorization: Bearer abc.def-123')).toBe('Authorization: Bearer [redacted]')
    expect(redact('GET /cb?code=9f8e7d&next=%2Fdecks&access_token=zzz')).toBe('GET /cb?code=[redacted]&next=%2Fdecks&access_token=[redacted]')
    expect(redact('signed in as ann.lee@example.com failed')).toBe('signed in as [email] failed')
  })

  it('leaves ordinary text alone', () => {
    expect(redact('sync phase=offline pending=0 browserOnline=true')).toBe('sync phase=offline pending=0 browserOnline=true')
  })
})
