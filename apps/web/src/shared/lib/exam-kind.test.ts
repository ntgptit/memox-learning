import { describe, expect, it } from 'vitest'

import { examKindOf } from './exam-kind'

describe('examKindOf (TPK-KIND-01, 05)', () => {
  it('reads a missing or unknown kind as a test', () => {
    expect([undefined, null, 'test', 'other', 'practice'].map(examKindOf)).toEqual(['test', 'test', 'test', 'test', 'practice'])
  })
})
