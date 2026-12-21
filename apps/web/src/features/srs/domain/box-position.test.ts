import { describe, expect, it } from 'vitest'

import { isSrsBoxPosition, summarizeSrsBox } from './box-position'

describe('isSrsBoxPosition', () => {
  it.each([0, 1, 4, 7, 100])('accepts %i (allowed by srs_boxes.position check)', (value) => {
    expect(isSrsBoxPosition(value)).toBe(true)
  })

  it.each([-1, 8, 99, 101, 1.5, Number.NaN])('rejects %d', (value) => {
    expect(isSrsBoxPosition(value)).toBe(false)
  })
})

describe('summarizeSrsBox', () => {
  it('maps box 0 to new with no filled boxes', () => {
    expect(summarizeSrsBox(0)).toEqual({ stage: 'new', filledBoxes: 0, totalBoxes: 7 })
  })

  it('maps learning boxes to their position', () => {
    expect(summarizeSrsBox(3)).toEqual({ stage: 'learning', filledBoxes: 3, totalBoxes: 7 })
    expect(summarizeSrsBox(7)).toEqual({ stage: 'learning', filledBoxes: 7, totalBoxes: 7 })
  })

  it('maps box 100 to learned with every box filled', () => {
    expect(summarizeSrsBox(100)).toEqual({ stage: 'learned', filledBoxes: 7, totalBoxes: 7 })
  })
})
