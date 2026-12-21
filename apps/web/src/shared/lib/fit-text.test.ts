import { describe, expect, it } from 'vitest'

import { fitTextSize, scaledFitBounds } from './fit-text'

function fitsIn(contentWidth: number, text: string) {
  const ems = [...text].reduce((sum, char) => sum + (char === ' ' ? 0.3 : /[가-힣]/.test(char) ? 1 : 0.55), 0)
  return (size: number) => ems * size <= contentWidth
}

const DESKTOP = { max: 112, min: 48, width: 412 }
const PHONE = { max: 56, min: 32, width: 264 }

describe('fitTextSize', () => {
  it('keeps the largest size when the word fits on one line', () => {
    expect(fitTextSize({ max: DESKTOP.max, min: DESKTOP.min, fits: fitsIn(DESKTOP.width, '국수') })).toEqual({ size: 112, wraps: false })
  })

  it('shrinks a long Korean phrase to one line on desktop', () => {
    expect(fitTextSize({ max: DESKTOP.max, min: DESKTOP.min, fits: fitsIn(DESKTOP.width, '냉장고에서 꺼내요') })).toEqual({ size: 49, wraps: false })
  })

  it('wraps the same phrase at the smallest size on a phone', () => {
    expect(fitTextSize({ max: PHONE.max, min: PHONE.min, fits: fitsIn(PHONE.width, '냉장고에서 꺼내요') })).toEqual({ size: 32, wraps: true })
  })

  it('wraps an English phrase that cannot fit at the smallest desktop size', () => {
    expect(fitTextSize({ max: DESKTOP.max, min: DESKTOP.min, fits: fitsIn(DESKTOP.width, 'negotiate a contract') })).toEqual({ size: 48, wraps: true })
    expect(fitTextSize({ max: PHONE.max, min: PHONE.min, fits: fitsIn(PHONE.width, 'negotiate a contract') })).toEqual({ size: 32, wraps: true })
  })

  it('returns the largest fitting whole pixel, not just any fitting size', () => {
    const fits = (size: number) => size <= 77.6
    expect(fitTextSize({ max: 112, min: 48, fits })).toEqual({ size: 77, wraps: false })
  })

  it('treats a range whose minimum is above its maximum as the maximum only', () => {
    expect(fitTextSize({ max: 40, min: 60, fits: () => false })).toEqual({ size: 40, wraps: true })
  })
})

describe('scaledFitBounds', () => {
  it('keeps the design bounds at the default card font', () => {
    expect(scaledFitBounds({ max: 112, min: 48 }, 0)).toEqual({ max: 112, min: 48 })
  })

  it('moves both bounds by the learner card font offset', () => {
    expect(scaledFitBounds({ max: 56, min: 32 }, 6)).toEqual({ max: 62, min: 38 })
  })

  it('never goes below the floor when the offset is negative', () => {
    expect(scaledFitBounds({ max: 56, min: 32 }, -16, 24)).toEqual({ max: 40, min: 24 })
  })
})
