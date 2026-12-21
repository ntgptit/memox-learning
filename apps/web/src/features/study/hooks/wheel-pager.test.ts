import { describe, expect, it } from 'vitest'

import { createWheelPager } from './wheel-pager'

const wheel = (deltaY: number, now: number, extra: { deltaX?: number; deltaMode?: number } = {}) => ({ deltaX: 0, deltaMode: 0, ...extra, deltaY, now })

describe('createWheelPager', () => {
  it('turns one page forward or back once the gesture reaches the threshold', () => {
    const pager = createWheelPager()
    expect(pager.feed(wheel(30, 0))).toBe(0)
    expect(pager.feed(wheel(30, 20))).toBe(0)
    expect(pager.feed(wheel(30, 40))).toBe(1)
    const other = createWheelPager()
    expect(other.feed(wheel(-100, 0))).toBe(-1)
  })

  it('turns one page for a whole hard scroll: the inertia tail is swallowed, and keeps being swallowed while it lasts', () => {
    const pager = createWheelPager()
    const turns: number[] = []
    for (let at = 0; at < 1500; at += 16) turns.push(pager.feed(wheel(Math.max(2, 120 - at / 4), at)))
    expect(turns.filter((turn) => turn !== 0)).toEqual([1])
  })

  it('turns the next page for a new gesture after the cooldown (a pause), in either direction', () => {
    const pager = createWheelPager()
    expect(pager.feed(wheel(100, 0))).toBe(1)
    expect(pager.feed(wheel(100, 300))).toBe(0)
    expect(pager.feed(wheel(100, 1000))).toBe(1)
    expect(pager.feed(wheel(-100, 2000))).toBe(-1)
  })

  it('starts the sum again after a pause or a change of direction, so small nudges do not add up', () => {
    const pager = createWheelPager()
    expect(pager.feed(wheel(50, 0))).toBe(0)
    expect(pager.feed(wheel(50, 500))).toBe(0)
    expect(pager.feed(wheel(-50, 520))).toBe(0)
    expect(pager.feed(wheel(-40, 540))).toBe(-1)
  })

  it('ignores a sideways wheel and counts lines and pages in pixels', () => {
    const pager = createWheelPager({ pageHeight: 1000 })
    expect(pager.feed(wheel(10, 0, { deltaX: 80 }))).toBe(0)
    expect(pager.feed(wheel(0, 10))).toBe(0)
    expect(pager.feed(wheel(5, 20, { deltaMode: 1 }))).toBe(1)
    const byPage = createWheelPager({ pageHeight: 1000 })
    expect(byPage.feed(wheel(0.1, 0, { deltaMode: 2 }))).toBe(1)
  })
})
