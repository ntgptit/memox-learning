import { defineStatement } from '@/infrastructure/powersync/sql-statement'
import { describeErrorDetail } from '@/shared/logging/describe-error'
import { createRepeatGate, quietLevel } from '@/shared/logging/log-noise'
import type { LogLevel, LogRecord, LogSink } from '@/shared/logging/logger'
import { redact } from '@/shared/logging/redact'

import { describeDevice, type DeviceKind } from './describe-device'
import { currentLogSource, type LogSource } from './log-source'
import insertClientLogSql from './sql/insert-client-log.sql?raw'

const DEVICE_KEY = 'studybloom.deviceId'
const FLUSH_DELAY_MS = 1_000
const RETRY_DELAY_MS = 5_000
const MAX_WAITING = 200
const BATCH_SIZE = 50

const insertClientLog = defineStatement(insertClientLogSql)

export interface LogDatabase {
  writeTransaction(callback: (transaction: { execute(sql: string, parameters?: unknown[]): Promise<unknown> }) => Promise<void>): Promise<void>
}

export interface DeviceLog {
  sink: LogSink
  attach(database: LogDatabase | null): void
}

function deviceId(): string {
  try {
    const known = localStorage.getItem(DEVICE_KEY)
    if (known !== null) return known
    const created = crypto.randomUUID()
    localStorage.setItem(DEVICE_KEY, created)
    return created
  } catch {
    return crypto.randomUUID()
  }
}

let deviceKind: DeviceKind | undefined

type LogLine = Readonly<{
  level: LogLevel
  logger: string
  message: string
  details: string | null
  repeat: number | undefined
}>

function lineOf(record: LogRecord, level: LogLevel): Omit<LogLine, 'repeat'> {
  return {
    level,
    logger: record.logger.slice(0, 64),
    message: redact(record.message).slice(0, 1_000),
    details: record.error === undefined ? null : redact(describeErrorDetail(record.error)).slice(0, 4_000),
  }
}

function repeatKey(line: Omit<LogLine, 'repeat'>): string {
  return `${line.logger}\n${line.message}\n${line.details?.split('\n', 1)[0] ?? ''}`
}

function parameters(line: LogLine, device: string, session: string, source: LogSource): unknown[] {
  deviceKind ??= describeDevice(navigator.userAgent, navigator.maxTouchPoints)
  const context = {
    os: deviceKind.os,
    browser: deviceKind.browser,
    online: navigator.onLine,
    installedApp: window.matchMedia('(display-mode: standalone)').matches,
    path: window.location.pathname,
    ...source,
    ...(line.repeat === undefined ? {} : { repeat: line.repeat }),
  }
  return [
    crypto.randomUUID(),
    device,
    session,
    new Date().toISOString(),
    line.level,
    line.logger,
    line.message,
    line.details,
    JSON.stringify(context),
    __APP_VERSION__,
  ]
}

export function createDeviceLog(): DeviceLog {
  const off = import.meta.env.VITE_REMOTE_LOGS === 'off'
  let device: string | undefined
  let source: LogSource | undefined
  const session = crypto.randomUUID()
  const repeatGate = createRepeatGate()
  let waiting: unknown[][] = []
  let database: LogDatabase | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let writing = false

  const schedule = (delayMs: number) => {
    timer ??= setTimeout(() => {
      timer = undefined
      void flush()
    }, delayMs)
  }

  async function flush(): Promise<void> {
    const target = database
    if (target === null || writing || waiting.length === 0) return
    writing = true
    const batch = waiting.slice(0, BATCH_SIZE)
    try {
      await target.writeTransaction(async (transaction) => {
        for (const row of batch) await transaction.execute(insertClientLog.sql, row)
      })
      waiting = waiting.filter((row) => !batch.includes(row))
      if (waiting.length > 0) schedule(FLUSH_DELAY_MS)
    } catch {
      schedule(RETRY_DELAY_MS)
    } finally {
      writing = false
    }
  }

  return {
    sink(record) {
      if (off || record.level === 'debug') return
      const line = lineOf(record, quietLevel(record, navigator.onLine))
      let repeat: number | undefined
      if (line.level === 'warn' || line.level === 'error') {
        const answer = repeatGate(repeatKey(line))
        if (!answer.write) return
        repeat = answer.repeat
      }
      device ??= deviceId()
      source ??= currentLogSource()
      waiting.push(parameters({ ...line, repeat }, device, session, source))
      if (waiting.length > MAX_WAITING) waiting = waiting.slice(waiting.length - MAX_WAITING)
      if (database !== null) schedule(FLUSH_DELAY_MS)
    },
    attach(next) {
      database = next
      if (next !== null) schedule(0)
    },
  }
}

export const deviceLog = createDeviceLog()
