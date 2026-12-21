import { durationParts } from '@/shared/lib/dates'

export function clockOffset(serverNow: string, deviceNow: number): number {
  const server = Date.parse(serverNow)
  return Number.isNaN(server) ? 0 : server - deviceNow
}

export function audioDeadline(startedAt: string, durationSeconds: number): string | null {
  const started = Date.parse(startedAt)
  if (!Number.isFinite(started) || !Number.isFinite(durationSeconds) || durationSeconds <= 0) return null
  return new Date(started + Math.ceil(durationSeconds * 1000)).toISOString()
}

export function remainingMs(deadlineAt: string, offsetMs: number, deviceNow: number): number {
  return Math.max(0, Date.parse(deadlineAt) - (deviceNow + offsetMs))
}

export interface ClockParts {
  hours: number
  minutes: number
  seconds: number
}

export function clockParts(ms: number, round: 'up' | 'down' = 'down'): ClockParts {
  const { days, hours, minutes, seconds } = durationParts(round === 'up' ? Math.ceil(ms / 1000) * 1000 : ms)
  return { hours: days * 24 + hours, minutes, seconds }
}

const two = (value: number) => String(value).padStart(2, '0')

export function countdownParts(ms: number): { days: number; clock: string } {
  const { days, hours, minutes, seconds } = durationParts(ms)
  return { days, clock: `${two(hours)}:${two(minutes)}:${two(seconds)}` }
}

export function formatClock(ms: number, round: 'up' | 'down' = 'down'): string {
  const { hours, minutes, seconds } = clockParts(ms, round)
  return hours > 0 ? `${hours}:${two(minutes)}:${two(seconds)}` : `${two(minutes)}:${two(seconds)}`
}

export const CLOCK_WARNINGS_MS: readonly number[] = [5 * 60_000, 60_000]

export function crossedWarning(previousMs: number, currentMs: number): number | null {
  const crossed = CLOCK_WARNINGS_MS.filter((mark) => previousMs > mark && currentMs <= mark && currentMs > 0)
  return crossed.length === 0 ? null : Math.min(...crossed)
}

export type ClockUrgency = 'normal' | 'soon' | 'last'

export function clockUrgency(remaining: number): ClockUrgency {
  const [first, last] = [Math.max(...CLOCK_WARNINGS_MS), Math.min(...CLOCK_WARNINGS_MS)]
  if (remaining <= last) return 'last'
  if (remaining <= first) return 'soon'
  return 'normal'
}
