// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'

import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'

import { readOfflineContent, syncSummaryOf, syncToneOf } from './use-sync-summary'

function fakeDatabase(rows: { exams: readonly string[]; coverage: readonly { ebook_id: string; published_chapters: number; local_revisions: number }[] }): LocalDatabase {
  return {
    getAll: async (sql: string) => (sql.includes('exam_version_contents') ? rows.exams.map((id) => ({ version_id: id })) : rows.coverage),
  } as unknown as LocalDatabase
}

describe('the sync summary', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('gives each sync status a tone, and none known yet stays muted', () => {
    expect(syncToneOf('synced')).toBe('ok')
    expect(syncToneOf('syncing')).toBe('busy')
    expect(syncToneOf('offline')).toBe('warn')
    expect(syncToneOf('error')).toBe('danger')
    expect(syncToneOf('localOnly')).toBe('muted')
    expect(syncToneOf(undefined)).toBe('muted')
  })

  it('reports the waiting changes and the last sync, never a negative count', () => {
    const at = new Date('2026-12-16T08:00:00Z')
    const summary = syncSummaryOf({ status: 'syncing', pendingChanges: 3, lastSyncedAt: at }, { status: 'idle' })
    expect(summary).toEqual({ status: 'syncing', tone: 'busy', pendingChanges: 3, lastSyncedAt: at, hasPending: true, offline: { status: 'idle' } })
    expect(syncSummaryOf({ status: 'synced', pendingChanges: -1, lastSyncedAt: null }, { status: 'loading' }).hasPending).toBe(false)
  })

  it('counts the exams and the fully downloaded books kept on the device', async () => {
    window.localStorage.setItem('memox:exam-media-index:v1', JSON.stringify({ v1: { mediaIds: ['m1'], bytes: 2048, cachedAt: '2026-12-16T00:00:00Z' } }))
    const database = fakeDatabase({
      exams: ['v1', 'v2', 'v2'],
      coverage: [
        { ebook_id: 'b1', published_chapters: 3, local_revisions: 3 },
        { ebook_id: 'b2', published_chapters: 3, local_revisions: 1 },
      ],
    })
    expect(await readOfflineContent(database)).toEqual({ exams: 2, examMediaBytes: 2048, ebooks: 1 })
  })
})
