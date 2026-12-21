import { describeError } from './describe-error'
import type { LogLevel, LogRecord } from './logger'

const HARMLESS = [/ResizeObserver loop (completed with undelivered notifications|limit exceeded)/, /InvalidStateError: Transition was aborted/]

const NETWORK_FAILURES = [
  /Failed to fetch/,
  /FunctionsFetchError/,
  /NetworkError when attempting to fetch/,
  /\bLoad failed\b/,
  /sync failed while connected/,
  /sync connection failed/,
]

const WRITE_EVERY_TIME_UNTIL = 5

function recordText(record: LogRecord): string {
  return record.error === undefined ? record.message : `${record.message} ${describeError(record.error)}`
}

export function quietLevel(record: LogRecord, online: boolean): LogLevel {
  if (record.level !== 'warn' && record.level !== 'error') return record.level
  const text = recordText(record)
  if (HARMLESS.some((pattern) => pattern.test(text))) return 'info'
  if (!online && NETWORK_FAILURES.some((pattern) => pattern.test(text))) return 'info'
  return record.level
}

export type RepeatAnswer = Readonly<{ write: boolean; repeat?: number }>

function isPowerOfTen(count: number): boolean {
  let rest = count
  while (rest >= 10 && rest % 10 === 0) rest /= 10
  return rest === 1
}

export function createRepeatGate(): (key: string) => RepeatAnswer {
  const counts = new Map<string, number>()
  return (key) => {
    const count = (counts.get(key) ?? 0) + 1
    counts.set(key, count)
    if (count <= WRITE_EVERY_TIME_UNTIL) return { write: true }
    if (isPowerOfTen(count)) return { write: true, repeat: count }
    return { write: false }
  }
}
