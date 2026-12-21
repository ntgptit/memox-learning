import { describe, expect, it } from 'vitest'

import { bestOf } from './exam-best-of'

const scope = (name: string, maxes: number[]) => ({ scope: name, best: 1, trend: maxes.map((maxScore) => ({ maxScore })) })

describe('bestOf', () => {
  it('leads with the whole exam, else the first scope, on the scale of its latest attempt', () => {
    expect(bestOf([scope('listening', [100]), scope('full', [200, 300])])).toMatchObject({ scope: { scope: 'full' }, max: 300 })
    expect(bestOf([scope('reading', [100])])).toMatchObject({ scope: { scope: 'reading' }, max: 100 })
  })

  it('has nothing to show without scopes or without a scored attempt', () => {
    expect(bestOf([])).toBeNull()
    expect(bestOf([scope('full', [])])).toBeNull()
  })
})
