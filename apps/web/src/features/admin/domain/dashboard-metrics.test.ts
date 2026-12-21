import { describe, expect, it } from 'vitest'

import { dashboardKpis, KPIS_WITHOUT_WEEK_CHANGE, percentDelta } from './dashboard-metrics'

describe('percentDelta', () => {
  it('gives the rounded change against the week before', () => {
    expect(percentDelta(412, 389)).toEqual({ percent: 6, direction: 'up' })
    expect(percentDelta(318, 342)).toEqual({ percent: -7, direction: 'down' })
    expect(percentDelta(150, 100)).toEqual({ percent: 50, direction: 'up' })
    expect(percentDelta(0, 10)).toEqual({ percent: -100, direction: 'down' })
  })

  it('is flat at zero when nothing changed, including two empty weeks', () => {
    expect(percentDelta(20, 20)).toEqual({ percent: 0, direction: 'flat' })
    expect(percentDelta(0, 0)).toEqual({ percent: 0, direction: 'flat' })
  })

  it('has no percent when the week before was empty but this week is not', () => {
    expect(percentDelta(5, 0)).toEqual({ percent: null, direction: 'up' })
  })

  it('treats a missing number as zero', () => {
    expect(percentDelta(Number.NaN, 4)).toEqual({ percent: -100, direction: 'down' })
    expect(percentDelta(3, Number.POSITIVE_INFINITY)).toEqual({ percent: null, direction: 'up' })
  })
})

describe('dashboardKpis', () => {
  const input = {
    learnersActive7d: 412, learnersActivePrev7d: 389, accountsNew7d: 38, accountsNewPrev7d: 31, sessions7d: 2410, sessionsPrev7d: 2205,
    examAttempts7d: 318, examAttemptsPrev7d: 342, ebookReads7d: 147,
  }

  it('pairs each 7-day number with the week before, in a fixed order', () => {
    const kpis = dashboardKpis(input)
    expect(kpis.map((item) => item.id)).toEqual(['learnersActive', 'accountsNew', 'sessions', 'examAttempts', 'ebookReads'])
    expect(kpis[0]).toEqual({ id: 'learnersActive', value: 412, previous: 389, delta: { percent: 6, direction: 'up' } })
    expect(kpis[3]?.delta).toEqual({ percent: -7, direction: 'down' })
  })

  it('gives book reads no change against last week, since a re-read moves read_at and would count the same book in the newer week', () => {
    expect(dashboardKpis(input)[4]).toEqual({ id: 'ebookReads', value: 147, previous: null, delta: null })
    expect(KPIS_WITHOUT_WEEK_CHANGE.has('ebookReads')).toBe(true)
  })

  it('has no change when the server sends no number for the week before, rather than calling every KPI new', () => {
    const kpis = dashboardKpis({ ...input, learnersActivePrev7d: null, sessionsPrev7d: null })
    expect(kpis[0]).toEqual({ id: 'learnersActive', value: 412, previous: null, delta: null })
    expect(kpis[2]).toEqual({ id: 'sessions', value: 2410, previous: null, delta: null })
    expect(kpis[1]?.delta).toEqual({ percent: 23, direction: 'up' })
  })
})
