import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { localSchemaSql } from '../../../../tests/local-schema'
import { pendingCrud } from '../../../../tests/pending-crud'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'
import { useInboxMarksStore } from '../stores/inbox-marks-store'

import { useInbox } from './use-inbox'

const sqlite = vi.hoisted(() => ({ current: null as unknown }))

vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => sqlite.current }))

const OWNER = '00000000-0000-4000-8000-0000000000aa'

class FakeLocalDatabase extends SqliteTestDatabase {
  private handlers: (() => void)[] = []

  onChangeWithCallback(handler: { onChange: () => void | Promise<void> }): () => void {
    const run = () => void handler.onChange()
    this.handlers.push(run)
    return () => {
      this.handlers = this.handlers.filter((candidate) => candidate !== run)
    }
  }

  changed(): void {
    for (const handler of this.handlers) handler()
  }

  add(id: string, updatedAt: string, extra: Record<string, unknown> = {}): void {
    const row = { id, recipient_id: OWNER, category: 'class', kind: 'class.assignment_new', actionable: 0, counts_badge: 1, payload: '{}', count: 1, created_at: updatedAt, updated_at: updatedAt, ...extra }
    const columns = Object.keys(row)
    this.raw.prepare(`INSERT INTO notifications (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`).run(...(Object.values(row) as (string | number | null)[]))
  }
}

describe('useInbox', () => {
  let database: FakeLocalDatabase

  beforeEach(() => {
    database = new FakeLocalDatabase(localSchemaSql())
    sqlite.current = database
    useInboxMarksStore.getState().resetFor(null)
  })

  it('stays loading without a database', () => {
    sqlite.current = null
    expect(renderHook(() => useInbox()).result.current.status).toBe('loading')
  })

  it('keeps the identity of its actions across renders, so an effect that lists one does not loop', async () => {
    database.add('a', '2026-10-20T10:00:00.000Z')
    const { result, rerender } = renderHook(() => useInbox())
    await waitFor(() => expect(result.current.status).toBe('ready'))
    const { open, read, readAll } = result.current
    act(() => result.current.open())
    rerender()
    expect(result.current.open).toBe(open)
    expect(result.current.read).toBe(read)
    expect(result.current.readAll).toBe(readAll)
  })

  it('shows the rows in three sections and counts the badge', async () => {
    database.add('a', '2026-10-20T10:00:00.000Z')
    database.add('b', '2026-10-20T09:00:00.000Z', { actionable: 1 })
    database.add('c', '2026-10-20T08:00:00.000Z', { read_at: '2026-10-20T08:30:00.000Z' })
    const { result } = renderHook(() => useInbox())
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.groups.unread.map((item) => item.id)).toEqual(['a'])
    expect(result.current.groups.waiting.map((item) => item.id)).toEqual(['b'])
    expect(result.current.groups.earlier.map((item) => item.id)).toEqual(['c'])
    expect(result.current.badge).toEqual({ value: 2, overflow: false })
  })

  it('opening clears the badge at once, keeps the rows unread and queues one mark', async () => {
    database.add('a', '2026-10-20T10:00:00.000Z')
    const { result } = renderHook(() => useInbox())
    await waitFor(() => expect(result.current.badge.value).toBe(1))
    act(() => result.current.open())
    expect(result.current.badge.value).toBe(0)
    expect(result.current.groups.unread).toHaveLength(1)
    await waitFor(() => expect(pendingCrud(database, 'notification_marks').filter((entry) => entry.data.op === 'opened')).toHaveLength(1))
  })

  it('reading a row moves it to earlier at once and queues a read mark for it', async () => {
    database.add('a', '2026-10-20T10:00:00.000Z')
    database.add('b', '2026-10-20T09:00:00.000Z')
    const { result } = renderHook(() => useInbox())
    await waitFor(() => expect(result.current.status).toBe('ready'))
    act(() => result.current.read('a'))
    expect(result.current.groups.earlier.map((item) => item.id)).toEqual(['a'])
    expect(result.current.groups.unread.map((item) => item.id)).toEqual(['b'])
    await waitFor(() => expect(pendingCrud(database, 'notification_marks').filter((entry) => entry.data.op === 'read').map((entry) => entry.data.notification_id)).toEqual(['a']))
  })

  it('reading all leaves what waits for an action, and a row that arrives later stays unread', async () => {
    database.add('a', '2026-10-20T10:00:00.000Z')
    database.add('w', '2026-10-20T09:00:00.000Z', { actionable: 1 })
    const { result } = renderHook(() => useInbox())
    await waitFor(() => expect(result.current.status).toBe('ready'))
    act(() => result.current.readAll())
    expect(result.current.groups.earlier.map((item) => item.id)).toEqual(['a'])
    expect(result.current.groups.waiting.map((item) => item.id)).toEqual(['w'])
    database.add('late', new Date(Date.now() + 60_000).toISOString())
    act(() => database.changed())
    await waitFor(() => expect(result.current.groups.unread.map((item) => item.id)).toEqual(['late']))
  })

  it('shows rows that arrive from sync', async () => {
    const { result } = renderHook(() => useInbox())
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.items).toEqual([])
    database.add('a', '2026-10-20T10:00:00.000Z')
    act(() => database.changed())
    await waitFor(() => expect(result.current.items.map((item) => item.id)).toEqual(['a']))
  })

  it('a device clock ahead does not hide new rows: read all covers only the versions the person saw', async () => {
    database.add('a', '2026-10-20T10:00:00.000Z')
    database.add('b', '2026-10-20T09:00:00.000Z')
    const { result } = renderHook(() => useInbox())
    await waitFor(() => expect(result.current.status).toBe('ready'))
    act(() => result.current.readAll())
    database.add('synced-later', '2026-10-21T00:00:00.000Z')
    act(() => database.changed())
    await waitFor(() => expect(result.current.groups.unread.map((item) => item.id)).toEqual(['synced-later']))
    await waitFor(() => expect(pendingCrud(database, 'notification_marks').map((entry) => entry.data.seen)).toEqual(['2026-10-20T10:00:00.000Z']))
  })

  it('a read mark carries the version of the row that was read', async () => {
    database.add('a', '2026-10-20T10:00:00.000Z')
    const { result } = renderHook(() => useInbox())
    await waitFor(() => expect(result.current.status).toBe('ready'))
    act(() => result.current.read('a'))
    await waitFor(() => expect(pendingCrud(database, 'notification_marks').map((entry) => entry.data.seen)).toEqual(['2026-10-20T10:00:00.000Z']))
  })

  it('pending marks survive a reload', async () => {
    database.add('a', '2026-10-20T10:00:00.000Z')
    const first = renderHook(() => useInbox())
    await waitFor(() => expect(first.result.current.status).toBe('ready'))
    act(() => first.result.current.read('a'))
    await waitFor(() => expect(pendingCrud(database, 'notification_marks')).toHaveLength(1))
    first.unmount()
    useInboxMarksStore.getState().resetFor(null)
    const { result } = renderHook(() => useInbox())
    await waitFor(() => expect(result.current.groups.earlier.map((item) => item.id)).toEqual(['a']))
  })

  it('marks of the previous account are dropped', async () => {
    database.add('a', '2026-10-20T10:00:00.000Z')
    const { result, rerender } = renderHook(() => useInbox())
    await waitFor(() => expect(result.current.status).toBe('ready'))
    act(() => result.current.read('a'))
    expect(result.current.groups.earlier.map((item) => item.id)).toEqual(['a'])
    const next = new FakeLocalDatabase(localSchemaSql())
    next.add('a', '2026-10-20T10:00:00.000Z')
    sqlite.current = next
    rerender()
    await waitFor(() => expect(result.current.groups.unread.map((item) => item.id)).toEqual(['a']))
  })
})
