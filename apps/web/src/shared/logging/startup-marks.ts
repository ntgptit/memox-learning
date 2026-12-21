import type { Logger } from './logger'

export const STARTUP_MARKS = ['auth-ready', 'database-open', 'account-initialized', 'permissions-answered', 'sync-connected'] as const
export type StartupMark = (typeof STARTUP_MARKS)[number]

const REPORT_AFTER_MS = 30_000

type Schedule = (run: () => void, delayMs: number) => () => void

const browserSchedule: Schedule = (run, delayMs) => {
  const timer = setTimeout(run, delayMs)
  return () => clearTimeout(timer)
}

export function createStartupMarks(clock: () => number = () => performance.now(), schedule: Schedule = browserSchedule) {
  const seen = new Map<StartupMark, number>()
  let target: Logger | null = null
  let reported = false
  let cancelTimer: () => void = () => undefined

  const write = () => {
    if (reported || target === null) return
    reported = true
    cancelTimer()
    const lines = STARTUP_MARKS.map((name) => `${name} ${seen.has(name) ? Math.round(seen.get(name) ?? 0) : '-'}`)
    target.info('startup marks', lines.join('\n'))
  }

  return {
    mark(name: StartupMark): void {
      if (seen.has(name)) return
      seen.set(name, clock())
      if (seen.size === STARTUP_MARKS.length) write()
    },
    report(log: Logger, waitMs = REPORT_AFTER_MS): void {
      if (target !== null) return
      target = log
      if (seen.size === STARTUP_MARKS.length) {
        write()
        return
      }
      cancelTimer = schedule(write, waitMs)
    },
  }
}

const startupMarks = createStartupMarks()

export function markStartup(name: StartupMark): void {
  startupMarks.mark(name)
}

export function reportStartup(log: Logger): void {
  startupMarks.report(log)
}
