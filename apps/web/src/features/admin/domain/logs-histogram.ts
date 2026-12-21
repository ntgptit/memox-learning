export const HISTOGRAM_HOURS = 24

export const HOUR_MS = 3_600_000

export interface HistogramLog {
  receivedAt: string
  level: string
}

export interface HistogramHourCount {
  hourStart: string
  errors: number
  warnings: number
}

export interface LogsHistogramBar {
  hourStart: string
  hourLabel: string
  errors: number
  warnings: number
}

export interface LogsHistogram {
  bars: LogsHistogramBar[]
  maxCount: number
  peakIndex: number | null
  errors: number
  warnings: number
}

export interface LogsTimeWindow {
  from: string
  to: string
}

function hourLabelOf(start: Date, timeZone: string | undefined): string {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(start)
}

function firstHourStartOf(now: Date): number {
  return Math.floor(now.getTime() / HOUR_MS) * HOUR_MS - (HISTOGRAM_HOURS - 1) * HOUR_MS
}

export function histogramWindow(now: Date): LogsTimeWindow {
  return { from: new Date(firstHourStartOf(now)).toISOString(), to: now.toISOString() }
}

export function isHourStart(value: string): boolean {
  const at = Date.parse(value)
  return Number.isFinite(at) && at % HOUR_MS === 0 && new Date(at).toISOString() === value
}

export function hourWindow(hourStart: string): LogsTimeWindow | null {
  if (!isHourStart(hourStart)) return null
  return { from: hourStart, to: new Date(Date.parse(hourStart) + HOUR_MS).toISOString() }
}

function emptyBars(now: Date, timeZone: string | undefined): { bars: LogsHistogramBar[]; firstHourStart: number } {
  const firstHourStart = firstHourStartOf(now)
  const bars = Array.from({ length: HISTOGRAM_HOURS }, (_, index) => {
    const start = new Date(firstHourStart + index * HOUR_MS)
    return { hourStart: start.toISOString(), hourLabel: hourLabelOf(start, timeZone), errors: 0, warnings: 0 }
  })
  return { bars, firstHourStart }
}

function barAt(bars: LogsHistogramBar[], firstHourStart: number, at: number, now: Date): LogsHistogramBar | undefined {
  if (!Number.isFinite(at) || at < firstHourStart || at > now.getTime()) return undefined
  return bars[Math.floor((at - firstHourStart) / HOUR_MS)]
}

function summarise(bars: LogsHistogramBar[]): LogsHistogram {
  let maxCount = 0
  let peakIndex: number | null = null
  bars.forEach((bar, index) => {
    const total = bar.errors + bar.warnings
    if (total > maxCount) {
      maxCount = total
      peakIndex = index
    }
  })
  return {
    bars,
    maxCount,
    peakIndex,
    errors: bars.reduce((sum, bar) => sum + bar.errors, 0),
    warnings: bars.reduce((sum, bar) => sum + bar.warnings, 0),
  }
}

export function logsHistogram(logs: readonly HistogramLog[], now: Date, timeZone?: string): LogsHistogram {
  const { bars, firstHourStart } = emptyBars(now, timeZone)
  for (const log of logs) {
    const bar = barAt(bars, firstHourStart, Date.parse(log.receivedAt), now)
    if (bar === undefined) continue
    if (log.level === 'error') bar.errors += 1
    else if (log.level === 'warn') bar.warnings += 1
  }
  return summarise(bars)
}

function count(value: number): number {
  return Number.isFinite(value) && value > 0 ? Math.trunc(value) : 0
}

export function logsHistogramFromCounts(counts: readonly HistogramHourCount[], now: Date, timeZone?: string): LogsHistogram {
  const { bars, firstHourStart } = emptyBars(now, timeZone)
  for (const hour of counts) {
    const bar = barAt(bars, firstHourStart, Date.parse(hour.hourStart), now)
    if (bar === undefined) continue
    bar.errors += count(hour.errors)
    bar.warnings += count(hour.warnings)
  }
  return summarise(bars)
}
