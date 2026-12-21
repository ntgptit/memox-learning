import { describe, expect, it } from 'vitest'

import { fitsOneRow } from './use-action-group-layout'

describe('fitsOneRow', () => {
  it('fits when the buttons and the gaps between them are no wider than the room', () => {
    expect(fitsOneRow([142, 126], 12, 280)).toBe(true)
    expect(fitsOneRow([142, 126], 12, 279.6)).toBe(true)
  })

  it('does not fit the three tools of the Học page on a 377 px phone (130 + 142 + 126 + 2 × 12 = 422)', () => {
    expect(fitsOneRow([130, 142, 126], 12, 377)).toBe(false)
  })

  it('fits an empty group', () => {
    expect(fitsOneRow([], 12, 0)).toBe(true)
  })
})
