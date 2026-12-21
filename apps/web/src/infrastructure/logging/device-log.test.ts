// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createDeviceLog, type LogDatabase } from './device-log'

function fakeDatabase() {
  const transactions: unknown[][][] = []
  const database: LogDatabase = {
    writeTransaction: vi.fn(async (callback) => {
      const rows: unknown[][] = []
      await callback({ execute: async (_sql: string, parameters: unknown[] = []) => void rows.push(parameters) })
      transactions.push(rows)
    }),
  }
  return { database, transactions }
}

const MESSAGE = 6
const record = (message: string, level: 'debug' | 'info' | 'warn' | 'error' = 'info', error?: unknown) => ({ level, logger: 'app-sync', message, ...(error === undefined ? {} : { error }) })

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('createDeviceLog', () => {
  it('holds records until a database is attached, then writes them in one transaction', async () => {
    const { database, transactions } = fakeDatabase()
    const log = createDeviceLog()
    log.sink(record('before sign-in'))
    log.sink(record('also before', 'warn'))
    await vi.advanceTimersByTimeAsync(5_000)
    expect(database.writeTransaction).not.toHaveBeenCalled()

    log.attach(database)
    await vi.advanceTimersByTimeAsync(0)
    expect(transactions).toHaveLength(1)
    expect(transactions[0]!.map((row) => row[MESSAGE])).toEqual(['before sign-in', 'also before'])
  })

  it('writes a row with ids, level, context as JSON, and secrets masked', async () => {
    const { database, transactions } = fakeDatabase()
    const log = createDeviceLog()
    log.attach(database)
    log.sink(record('refused for ann@example.com', 'error', new Error('Bearer abc123')))
    await vi.advanceTimersByTimeAsync(1_000)
    const [id, device, session, occurredAt, level, logger, message, details, context] = transactions[0]![0]!
    expect(id).toMatch(/^[0-9a-f-]{36}$/)
    expect(device).toMatch(/^[0-9a-f-]{36}$/)
    expect(session).toMatch(/^[0-9a-f-]{36}$/)
    expect(new Date(occurredAt as string).toString()).not.toBe('Invalid Date')
    expect([level, logger, message]).toEqual(['error', 'app-sync', 'refused for [email]'])
    const [headline, ...frames] = (details as string).split('\n')
    expect(headline).toBe('Error: Bearer [redacted]')
    expect(frames.length).toBeGreaterThan(0)
    expect(frames.join('\n')).not.toContain('abc123')
    expect(JSON.parse(context as string)).toMatchObject({ installedApp: true, os: 'Other', browser: 'Other' })
  })

  it('tags each row with the build environment and whether a test tool drove the browser', async () => {
    const { database, transactions } = fakeDatabase()
    const log = createDeviceLog()
    log.attach(database)
    log.sink(record('by hand'))
    await vi.advanceTimersByTimeAsync(1_000)
    expect(JSON.parse(transactions[0]![0]![8] as string)).toMatchObject({ env: 'local', automated: false })
    expect(JSON.parse(transactions[0]![0]![8] as string)).not.toHaveProperty('run')
  })

  it('carries the run id of an automated run', async () => {
    Object.defineProperty(navigator, 'webdriver', { configurable: true, get: () => true })
    vi.stubGlobal('__STUDYBLOOM_LOG_RUN__', 'verify-site:main:1')
    const { database, transactions } = fakeDatabase()
    const log = createDeviceLog()
    log.attach(database)
    log.sink(record('by a script'))
    await vi.advanceTimersByTimeAsync(1_000)
    expect(JSON.parse(transactions[0]![0]![8] as string)).toMatchObject({ env: 'local', automated: true, run: 'verify-site:main:1' })
    Reflect.deleteProperty(navigator, 'webdriver')
  })

  it('skips debug records and does nothing at all when switched off', async () => {
    const { database, transactions } = fakeDatabase()
    const log = createDeviceLog()
    log.attach(database)
    log.sink(record('noise', 'debug'))
    await vi.advanceTimersByTimeAsync(2_000)
    expect(transactions).toEqual([])

    vi.stubEnv('VITE_REMOTE_LOGS', 'off')
    const off = createDeviceLog()
    off.attach(database)
    off.sink(record('ignored'))
    await vi.advanceTimersByTimeAsync(2_000)
    expect(transactions).toEqual([])
  })

  it('retries a failed write later and keeps the records', async () => {
    const { database, transactions } = fakeDatabase()
    vi.mocked(database.writeTransaction).mockRejectedValueOnce(new Error('database is closing'))
    const log = createDeviceLog()
    log.attach(database)
    log.sink(record('a'))
    await vi.advanceTimersByTimeAsync(1_000)
    expect(transactions).toEqual([])
    await vi.advanceTimersByTimeAsync(5_000)
    expect(transactions.map((rows) => rows.map((row) => row[MESSAGE]))).toEqual([['a']])
  })

  it('writes at most 50 rows per transaction and keeps only the newest 200 while waiting', async () => {
    const { database, transactions } = fakeDatabase()
    const log = createDeviceLog()
    for (let index = 0; index < 230; index += 1) log.sink(record(String(index)))
    log.attach(database)
    await vi.advanceTimersByTimeAsync(10_000)
    expect(transactions.map((rows) => rows.length)).toEqual([50, 50, 50, 50])
    expect(transactions[0]![0]![MESSAGE]).toBe('30')
  })

  it('stops writing once detached (sign-out) and resumes with the next database', async () => {
    const first = fakeDatabase()
    const second = fakeDatabase()
    const log = createDeviceLog()
    log.attach(first.database)
    log.sink(record('one'))
    log.attach(null)
    await vi.advanceTimersByTimeAsync(2_000)
    expect(first.transactions).toEqual([])
    log.attach(second.database)
    await vi.advanceTimersByTimeAsync(0)
    expect(second.transactions.map((rows) => rows.map((row) => row[MESSAGE]))).toEqual([['one']])
  })
  it('writes twelve identical errors as six rows, the last with its repeat count', async () => {
    const { database, transactions } = fakeDatabase()
    const log = createDeviceLog()
    log.attach(database)
    for (let index = 0; index < 12; index += 1) log.sink(record('sync failed', 'error', new Error('boom')))
    log.sink(record('sync failed', 'info'))
    await vi.advanceTimersByTimeAsync(1_000)
    const rows = transactions.flat()
    expect(rows).toHaveLength(7)
    const contexts = rows.map((row) => JSON.parse(row[8] as string) as { repeat?: number })
    expect(contexts.map((context) => context.repeat)).toEqual([undefined, undefined, undefined, undefined, undefined, 10, undefined])
  })

  it('stores known harmless errors as info', async () => {
    const { database, transactions } = fakeDatabase()
    const log = createDeviceLog()
    log.attach(database)
    log.sink({ level: 'error', logger: 'device-logging', message: 'uncaught error', error: 'ResizeObserver loop limit exceeded' })
    await vi.advanceTimersByTimeAsync(1_000)
    expect(transactions[0]![0]![4]).toBe('info')
  })
})
