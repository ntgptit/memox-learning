import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import { illustrationKeyField } from './illustration-key-schema'

const reply = z.object({ id: z.string(), illustration_key: illustrationKeyField })

describe('illustrationKeyField', () => {
  it('keeps the thirty keys', () => {
    expect(reply.parse({ id: 'a', illustration_key: 1 }).illustration_key).toBe(1)
    expect(reply.parse({ id: 'a', illustration_key: 30 }).illustration_key).toBe(30)
  })

  it('reads null, a missing field (server without the migration) and a value outside the set as null, without failing the reply', () => {
    expect(reply.parse({ id: 'a', illustration_key: null }).illustration_key).toBeNull()
    expect(reply.parse({ id: 'a' }).illustration_key).toBeNull()
    for (const value of [0, 31, 2.5, '4', true]) expect(reply.parse({ id: 'a', illustration_key: value }).illustration_key).toBeNull()
  })
})
