import type { AbstractPowerSyncDatabase } from '@powersync/web'
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'

import { applyExamMasteryUpload } from './exam-mastery-upload'

function fakeSupabase(result: { data: unknown; error: { code: string; message: string } | null }) {
  const calls: [string, unknown][] = []
  const client = {
    rpc: (name: string, args: unknown) => {
      calls.push([name, args])
      return Promise.resolve(result)
    },
  } as unknown as SupabaseClient
  return { client, calls }
}

function fakeDatabase(row: Record<string, unknown> | null) {
  const reads: unknown[][] = []
  const database = {
    getOptional: (_sql: string, parameters: unknown[]) => {
      reads.push(parameters)
      return Promise.resolve(row)
    },
  } as unknown as AbstractPowerSyncDatabase
  return { database, reads }
}

const entry = { id: 'm1', version_id: 'v1', question_ref: 'q3', box: 2, wrong_count: 1, streak: 1, next_review_at: '2026-12-19T00:00:00.000Z', last_wrong_at: '2026-12-15T00:00:00.000Z', last_reviewed_at: '2026-12-16T00:00:00.000Z', mastered_at: null, created_at: '2026-12-15T00:00:00.000Z', updated_at: '2026-12-16T00:00:00.000Z' }
const target = { id: 't1', format_id: 'f1', target_level: 2, target_score: null, exam_date: '2027-04-12', daily_minutes: 20, updated_at: '2026-12-16T00:00:00.000Z' }

describe('Exam Mastery uploads', () => {
  it('sends the latest local vault entry and target as they are kept on the device', async () => {
    const { client, calls } = fakeSupabase({ data: 'saved', error: null })
    const vault = fakeDatabase(entry)
    await applyExamMasteryUpload(client, vault.database, { kind: 'saveMistakeVault', entryId: 'm1' })
    const goal = fakeDatabase(target)
    await applyExamMasteryUpload(client, goal.database, { kind: 'saveExamTarget', targetId: 't1' })
    expect(vault.reads).toEqual([['m1']])
    expect(calls).toEqual([
      ['fc_exams_upsert_mistake_vault', { p_entry: entry }],
      ['fc_exams_save_target', { p_target: target }],
    ])
  })

  it('skips a row that is gone locally and deletes through the delete RPCs', async () => {
    const { client, calls } = fakeSupabase({ data: null, error: null })
    const { database } = fakeDatabase(null)
    await applyExamMasteryUpload(client, database, { kind: 'saveMistakeVault', entryId: 'm1' })
    await applyExamMasteryUpload(client, database, { kind: 'deleteMistakeVault', entryId: 'm1' })
    await applyExamMasteryUpload(client, database, { kind: 'deleteExamTarget', targetId: 't1' })
    expect(calls).toEqual([
      ['fc_exams_delete_mistake_vault', { p_id: 'm1' }],
      ['fc_exams_delete_target', { p_id: 't1' }],
    ])
  })

  it('throws the server error so the connector can retry or reject it, and refuses an unknown answer', async () => {
    const failing = fakeSupabase({ data: null, error: { code: '22023', message: 'unknown question' } })
    await expect(applyExamMasteryUpload(failing.client, fakeDatabase(entry).database, { kind: 'saveMistakeVault', entryId: 'm1' })).rejects.toMatchObject({ code: '22023' })
    const odd = fakeSupabase({ data: 'stale', error: null })
    await expect(applyExamMasteryUpload(odd.client, fakeDatabase(target).database, { kind: 'saveExamTarget', targetId: 't1' })).rejects.toThrow('Unexpected fc_exams_save_target result')
  })
})
