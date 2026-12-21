import { describe, expect, it } from 'vitest'

import { HISTOGRAM_HOURS, histogramWindow, hourWindow, isHourStart, logsHistogram, logsHistogramFromCounts } from './logs-histogram'

const now = new Date('2026-12-16T10:25:00Z')

describe('logsHistogram', () => {
  it('has 24 hourly bars, oldest first, ending with the hour of now, labelled in the given time zone', () => {
    const histogram = logsHistogram([], now, 'UTC')
    expect(histogram.bars).toHaveLength(HISTOGRAM_HOURS)
    expect(histogram.bars[0]).toEqual({ hourStart: '2026-12-15T11:00:00.000Z', hourLabel: '11:00', errors: 0, warnings: 0 })
    expect(histogram.bars.at(-1)).toEqual({ hourStart: '2026-12-16T10:00:00.000Z', hourLabel: '10:00', errors: 0, warnings: 0 })
    expect(logsHistogram([], now, 'Asia/Ho_Chi_Minh').bars.at(-1)?.hourLabel).toBe('17:00')
  })

  it('is empty with no peak when nothing came in', () => {
    expect(logsHistogram([], now, 'UTC')).toMatchObject({ maxCount: 0, peakIndex: null, errors: 0, warnings: 0 })
  })

  it('counts errors and warnings in the hour they were received, and ignores info', () => {
    const histogram = logsHistogram(
      [
        { receivedAt: '2026-12-16T10:24:59Z', level: 'error' },
        { receivedAt: '2026-12-16T10:00:00Z', level: 'warn' },
        { receivedAt: '2026-12-16T09:59:59Z', level: 'error' },
        { receivedAt: '2026-12-16T09:10:00Z', level: 'error' },
        { receivedAt: '2026-12-16T09:11:00Z', level: 'info' },
        { receivedAt: '2026-12-15T11:00:00Z', level: 'warn' },
      ],
      now,
      'UTC',
    )
    expect(histogram.bars.at(-1)).toMatchObject({ errors: 1, warnings: 1 })
    expect(histogram.bars.at(-2)).toMatchObject({ errors: 2, warnings: 0 })
    expect(histogram.bars[0]).toMatchObject({ errors: 0, warnings: 1 })
    expect(histogram).toMatchObject({ errors: 3, warnings: 2, maxCount: 2 })
  })

  it('marks the first busiest hour as the peak', () => {
    const histogram = logsHistogram(
      [
        { receivedAt: '2026-12-16T03:05:00Z', level: 'error' },
        { receivedAt: '2026-12-16T03:06:00Z', level: 'warn' },
        { receivedAt: '2026-12-16T07:05:00Z', level: 'error' },
        { receivedAt: '2026-12-16T07:06:00Z', level: 'error' },
      ],
      now,
      'UTC',
    )
    expect(histogram.maxCount).toBe(2)
    expect(histogram.bars[histogram.peakIndex ?? -1]?.hourStart).toBe('2026-12-16T03:00:00.000Z')
  })

  it('leaves out logs older than 24 hours, from the future, or with a broken time', () => {
    const histogram = logsHistogram(
      [
        { receivedAt: '2026-12-15T10:59:59Z', level: 'error' },
        { receivedAt: '2026-12-16T10:26:00Z', level: 'error' },
        { receivedAt: 'not a time', level: 'error' },
      ],
      now,
      'UTC',
    )
    expect(histogram).toMatchObject({ errors: 0, warnings: 0, peakIndex: null })
  })
})

describe('logsHistogramFromCounts', () => {
  it('lays the counts of the server on the same 24 bars, so a busy hour beyond one page of the list is counted in full', () => {
    const histogram = logsHistogramFromCounts(
      [
        { hourStart: '2026-12-16T03:00:00.000Z', errors: 80, warnings: 40 },
        { hourStart: '2026-12-16T10:00:00.000Z', errors: 1, warnings: 0 },
      ],
      now,
      'UTC',
    )
    expect(histogram.bars).toHaveLength(HISTOGRAM_HOURS)
    expect(histogram.bars.find((bar) => bar.hourStart === '2026-12-16T03:00:00.000Z')).toMatchObject({ errors: 80, warnings: 40 })
    expect(histogram).toMatchObject({ errors: 81, warnings: 40, maxCount: 120 })
    expect(histogram.bars[histogram.peakIndex ?? -1]?.hourStart).toBe('2026-12-16T03:00:00.000Z')
  })

  it('gives the same bars as the browser count for the same logs', () => {
    const logs = [
      { receivedAt: '2026-12-16T09:10:00Z', level: 'error' },
      { receivedAt: '2026-12-16T09:20:00Z', level: 'warn' },
      { receivedAt: '2026-12-15T12:00:00Z', level: 'error' },
    ]
    const counts = [
      { hourStart: '2026-12-16T09:00:00.000Z', errors: 1, warnings: 1 },
      { hourStart: '2026-12-15T12:00:00.000Z', errors: 1, warnings: 0 },
    ]
    expect(logsHistogramFromCounts(counts, now, 'UTC')).toEqual(logsHistogram(logs, now, 'UTC'))
  })

  it('leaves out hours outside the window and counts that are not whole positive numbers', () => {
    const histogram = logsHistogramFromCounts(
      [
        { hourStart: '2026-12-15T10:00:00.000Z', errors: 5, warnings: 5 },
        { hourStart: '2026-12-16T11:00:00.000Z', errors: 5, warnings: 5 },
        { hourStart: 'never', errors: 5, warnings: 5 },
        { hourStart: '2026-12-16T08:00:00.000Z', errors: Number.NaN, warnings: -3 },
      ],
      now,
      'UTC',
    )
    expect(histogram).toMatchObject({ errors: 0, warnings: 0, peakIndex: null })
  })
})

describe('the windows of the histogram', () => {
  it('reads the last 24 hours from the start of the oldest bar to now', () => {
    expect(histogramWindow(now)).toEqual({ from: '2026-12-15T11:00:00.000Z', to: '2026-12-16T10:25:00.000Z' })
  })

  it('gives one hour of a bar, end excluded, only for the start of a UTC hour', () => {
    expect(hourWindow('2026-12-16T03:00:00.000Z')).toEqual({ from: '2026-12-16T03:00:00.000Z', to: '2026-12-16T04:00:00.000Z' })
    expect(hourWindow('2026-12-16T03:30:00.000Z')).toBeNull()
    expect(isHourStart('2026-12-16T03:00:00.000Z')).toBe(true)
    expect(isHourStart('2026-12-16T03:00:00Z')).toBe(false)
    expect(isHourStart('soon')).toBe(false)
  })
})
