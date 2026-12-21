import { readFileSync } from 'node:fs'

import { expect, test, type Page } from '@playwright/test'

import { localRows, localSql, openSignedIn } from './support.js'

// The device log goes through the real PowerSync database of the e2e build: an insert-only table whose rows
// wait in PowerSync's upload queue. Uploading needs the backend, which these specs cut, so only the local
// half is checked here (the connector's batch upload is unit-tested).

test('the app logs into the insert-only client_logs table, and the queue holds the rows', async ({ page }) => {
  await openSignedIn(page, '/decks')

  // "device logging started" is logged at start-up, waits in memory until the database opens, then is written.
  await expect
    .poll(async () => (await localRows(page, "SELECT data FROM ps_crud WHERE json_extract(data, '$.type') = 'client_logs'")).length, { timeout: 15_000 })
    .toBeGreaterThan(0)

  const queued = (await localRows(page, "SELECT data FROM ps_crud WHERE json_extract(data, '$.type') = 'client_logs'")) as { data: string }[]
  const entries = queued.map((row) => JSON.parse(row.data) as { op: string; id: string; data: Record<string, string> })
  expect(entries.every((entry) => entry.op === 'PUT')).toBe(true)
  const started = entries.find((entry) => entry.data.message === 'device logging started')
  expect(started?.data).toMatchObject({ level: 'info', logger: 'device-logging' })
  expect(JSON.parse(started!.data.context!)).toMatchObject({ path: '/decks' })
  expect(started?.data.device_id).toMatch(/^[0-9a-f-]{36}$/)
})

test('device logs waiting in the queue are not counted as unsynced changes', async ({ page }) => {
  await openSignedIn(page, '/decks')
  await expect
    .poll(async () => (await localRows(page, "SELECT COUNT(*) AS n FROM ps_crud WHERE json_extract(data, '$.type') = 'client_logs'")) as { n: number }[], { timeout: 15_000 })
    .not.toEqual([{ n: 0 }])
  // The same statement the app uses for the sync chip and the sign-out warning.
  expect(await localRows(page, "SELECT COUNT(*) AS pending FROM ps_crud WHERE json_extract(data, '$.type') IS NOT 'client_logs'")).toEqual([{ pending: 0 }])
})

test('a failed sync connection is logged with the exception and what the device knew about the network', async ({ page }) => {
  // The backend is cut, so PowerSync cannot connect: the log must say more than "it failed".
  await openSignedIn(page, '/decks')
  const failures = async () => {
    const queued = (await localRows(page, "SELECT data FROM ps_crud WHERE json_extract(data, '$.type') = 'client_logs'")) as { data: string }[]
    return queued.map((row) => (JSON.parse(row.data) as { data: Record<string, string> }).data).filter((entry) => entry.message === 'sync connection failed')
  }
  await expect.poll(async () => (await failures()).length, { timeout: 30_000 }).toBeGreaterThan(0)

  const [failure] = await failures()
  expect(failure).toMatchObject({ level: 'warn', logger: 'sync-indicator' })
  const lines = failure!.details!.split('\n')
  // The exception by name, not only its message.
  expect(lines[0]).toMatch(/^\w*Error: .+/)
  expect(lines.find((line) => line.startsWith('probe: '))).toMatch(/^probe: powersync=(reachable|unreachable|timeout).* · supabase=(reachable|unreachable|timeout)/)
  expect(lines.find((line) => line.startsWith('token: '))).toMatch(/^token: (expires in \d+s|expired \d+s ago)$/)
  expect(lines.some((line) => line.startsWith('network: online='))).toBe(true)
  expect(lines.some((line) => /^page: visibility=\w+ age=\d+s$/.test(line))).toBe(true)
  // Nothing of the session may leak into a log line.
  expect(failure!.details).not.toMatch(/eyJ[\w-]{8,}\./)
})

/** The PowerSync Web Locks (sync and upload) this origin holds or waits for. */
async function syncLocks(page: Page) {
  return page.evaluate(async () => {
    const { held = [], pending = [] } = await navigator.locks.query()
    const names = (list: readonly LockInfo[]) => list.map((lock) => lock.name ?? '').filter((name) => name.startsWith('streaming-sync-'))
    return { held: names(held), pending: names(pending) }
  })
}

/** Switches what document.visibilityState reports and fires the event, as Android does when the app goes to the background. */
async function setPageHidden(page: Page, hidden: boolean) {
  await page.evaluate((next) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (next ? 'hidden' : 'visible') })
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)
}

test('a hidden page releases the sync locks, so a page on screen can sync, and takes them again when shown', async ({ page }) => {
  // Android has no SharedWorker: only the page holding these locks syncs. A page in the background must not keep them.
  await openSignedIn(page, '/decks')
  await expect.poll(async () => (await syncLocks(page)).held.length, { timeout: 15_000 }).toBeGreaterThan(0)

  await setPageHidden(page, true)
  await expect.poll(async () => syncLocks(page), { timeout: 10_000 }).toEqual({ held: [], pending: [] })
  // PowerSync retries a failed connection after a delay: a hidden page must not take the locks back meanwhile.
  await page.waitForTimeout(6_000)
  expect(await syncLocks(page)).toEqual({ held: [], pending: [] })

  await setPageHidden(page, false)
  await expect.poll(async () => (await syncLocks(page)).held.length, { timeout: 15_000 }).toBeGreaterThan(0)
})

test("the sync report's statements run on PowerSync's own tables, and count the queue per table", async ({ page }) => {
  // They read ps_oplog and ps_crud, which the unit tests' SQLite does not have: run them on the real database.
  const sqlOf = (name: string) => readFileSync(new URL(`../src/infrastructure/powersync/sql/${name}`, import.meta.url), 'utf8').replace(/^--.*$/gm, '').trim()
  await openSignedIn(page, '/decks')
  await localSql(
    page,
    "INSERT INTO decks (id, owner_id, first_language_id, second_language_id, first_name, second_name, is_hidden, created_at, updated_at) VALUES ('d-report', 'u1', 1, 2, 'Report', '', 0, '2026-11-12T00:00:00.000Z', '2026-11-12T00:00:00.000Z')",
  )

  const downloaded = await localRows(page, sqlOf('count-downloaded-rows-by-table.sql'))
  // Nothing comes down while the backend is cut; the statement still runs on the real operation log.
  expect(downloaded).toEqual([])
  await expect
    .poll(async () => (await localRows(page, sqlOf('count-pending-uploads-by-table.sql'))) as { table_name: string; pending: number }[])
    .toContainEqual({ table_name: 'decks', pending: 1 })
})
