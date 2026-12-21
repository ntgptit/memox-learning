import { UpdateType, type AbstractPowerSyncDatabase, type CrudEntry } from '@powersync/web'
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { applyEbookUpload } from './ebook-upload'
import { SupabaseConnector } from './supabase-connector'
import { hasUploadActivity, takeUploadTally } from './upload-tally'

type RpcResult = { data?: unknown; error: { code?: string; message: string } | null }

function fakeSupabase(rpcResult: RpcResult = { data: 'u1:b1', error: null }) {
  const calls: unknown[][] = []
  const client = {
    rpc: (name: string, params: unknown) => (calls.push(['rpc', name, params]), Promise.resolve(rpcResult)),
    from: (table: string) => (calls.push(['from', table]), {}),
    auth: {
      getSession: () => Promise.resolve({ data: { session: null }, error: null }),
    },
  }
  return { client: client as unknown as SupabaseClient, calls }
}

function fakeDatabase(crud: Partial<CrudEntry>[], rowsById: Readonly<Record<string, unknown>>) {
  const complete = vi.fn(() => Promise.resolve())
  const database = {
    getNextCrudTransaction: () => Promise.resolve({ crud, complete }),
    getOptional: (_sql: string, params?: unknown[]) => Promise.resolve(rowsById[String(params?.[0] ?? '')] ?? null),
  }
  return { database: database as unknown as AbstractPowerSyncDatabase, complete }
}

describe('ebook offline upload merge', () => {
  it('uploads active and tombstoned library rows through fc_ebooks_upsert_library', async () => {
    const { client, calls } = fakeSupabase({ data: 'u1:b1', error: null })
    const { database, complete } = fakeDatabase(
      [
        { table: 'user_ebook_library', id: 'u1:b1', op: UpdateType.PUT },
        { table: 'user_ebook_library', id: 'u1:b2', op: UpdateType.PATCH },
        { table: 'user_ebook_library', id: 'u1:missing', op: UpdateType.PATCH },
      ],
      {
        'u1:b1': { ebook_id: 'b1', added_at: '2026-12-16T08:00:00.000Z', deleted_at: null },
        'u1:b2': { ebook_id: 'b2', added_at: '2026-12-16T07:00:00.000Z', deleted_at: '2026-12-16T09:00:00.000Z' },
      },
    )

    await new SupabaseConnector(client, 'https://ps.example').uploadData(database)

    expect(calls).toEqual([
      ['rpc', 'fc_ebooks_upsert_library', { p_ebook_id: 'b1', p_added_at: '2026-12-16T08:00:00.000Z', p_deleted_at: null }],
      ['rpc', 'fc_ebooks_upsert_library', { p_ebook_id: 'b2', p_added_at: '2026-12-16T07:00:00.000Z', p_deleted_at: '2026-12-16T09:00:00.000Z' }],
    ])
    expect(complete).toHaveBeenCalledOnce()
  })

  it('uploads book-level reading progress through fc_ebooks_upsert_book_progress', async () => {
    const { client, calls } = fakeSupabase({ data: 'u1:b1', error: null })
    const { database, complete } = fakeDatabase(
      [{ table: 'user_ebook_book_progress', id: 'u1:b1', op: UpdateType.PUT }],
      {
        'u1:b1': {
          ebook_id: 'b1',
          chapter_id: 'c1',
          page_id: 'p3',
          block_id: 'blk-4',
          read_at: '2026-12-16T10:15:00.000Z',
        },
      },
    )

    await new SupabaseConnector(client, 'https://ps.example').uploadData(database)

    expect(calls).toEqual([
      [
        'rpc',
        'fc_ebooks_upsert_book_progress',
        {
          p_ebook_id: 'b1',
          p_chapter_id: 'c1',
          p_page_id: 'p3',
          p_block_id: 'blk-4',
          p_read_at: '2026-12-16T10:15:00.000Z',
        },
      ],
    ])
    expect(complete).toHaveBeenCalledOnce()
  })

  it('uploads chapter progress through fc_ebooks_upsert_chapter_progress with numeric defaults', async () => {
    const { client, calls } = fakeSupabase({ data: 'u1:c1', error: null })
    const { database, complete } = fakeDatabase(
      [
        { table: 'user_ebook_chapter_progress', id: 'u1:c1', op: UpdateType.PATCH },
        { table: 'user_ebook_chapter_progress', id: 'u1:c2', op: UpdateType.PUT },
      ],
      {
        'u1:c1': {
          ebook_id: 'b1',
          chapter_id: 'c1',
          revision_id: 'r2',
          page_id: 'p5',
          block_id: 'blk-8',
          char_offset: 42,
          block_position: 7,
          completion_pct: 85,
          read_at: '2026-12-16T10:20:00.000Z',
        },
        'u1:c2': {
          ebook_id: 'b1',
          chapter_id: 'c2',
          revision_id: null,
          page_id: null,
          block_id: null,
          char_offset: null,
          block_position: null,
          completion_pct: null,
          read_at: '2026-12-16T10:25:00.000Z',
        },
      },
    )

    await new SupabaseConnector(client, 'https://ps.example').uploadData(database)

    expect(calls).toEqual([
      [
        'rpc',
        'fc_ebooks_upsert_chapter_progress',
        {
          p_ebook_id: 'b1',
          p_chapter_id: 'c1',
          p_revision_id: 'r2',
          p_page_id: 'p5',
          p_block_id: 'blk-8',
          p_char_offset: 42,
          p_block_position: 7,
          p_completion_pct: 85,
          p_read_at: '2026-12-16T10:20:00.000Z',
        },
      ],
      [
        'rpc',
        'fc_ebooks_upsert_chapter_progress',
        {
          p_ebook_id: 'b1',
          p_chapter_id: 'c2',
          p_revision_id: null,
          p_page_id: null,
          p_block_id: null,
          p_char_offset: 0,
          p_block_position: 0,
          p_completion_pct: 0,
          p_read_at: '2026-12-16T10:25:00.000Z',
        },
      ],
    ])
    expect(complete).toHaveBeenCalledOnce()
  })

  it('uploads answer events through fc_ebooks_record_answer_event with parsed answer_json, SQLite booleans, r1-r2-r3 exercise_version forwarding, deleted_at tombstones and a stable event id for rows saved before event ids', async () => {
    const { client, calls } = fakeSupabase({ data: { id: 'u1:c1:ex1:i1:1', status: 'accepted' }, error: null })
    const { database, complete } = fakeDatabase(
      [
        { table: 'user_ebook_answers', id: 'u1:c1:ex1:i1:1', op: UpdateType.PUT },
        { table: 'user_ebook_answers', id: 'u1:c1:ex1:i1:2', op: UpdateType.PATCH },
        { table: 'user_ebook_answers', id: 'u1:c1:ex1:i1:3', op: UpdateType.PATCH },
      ],
      {
        'u1:c1:ex1:i1:1': {
          ebook_id: 'b1',
          chapter_id: 'c1',
          revision_id: 'r1',
          exercise_version: 1,
          block_id: 'ex1',
          item_id: 'i1',
          answer_json: '{"selected":"A"}',
          is_checked: 0,
          is_correct: null,
          client_event_at: '2026-12-16T11:00:00.000Z',
          deleted_at: null,
          client_event_id: 'ev-1',
        },
        'u1:c1:ex1:i1:2': {
          ebook_id: 'b1',
          chapter_id: 'c1',
          revision_id: 'r2',
          exercise_version: 2,
          block_id: 'ex1',
          item_id: 'i1',
          answer_json: '["go","went"]',
          is_checked: 1,
          is_correct: 1,
          client_event_at: '2026-12-16T11:05:00.000Z',
          deleted_at: null,
          client_event_id: 'ev-2',
        },
        'u1:c1:ex1:i1:3': {
          ebook_id: 'b1',
          chapter_id: 'c1',
          revision_id: 'r3',
          exercise_version: 3,
          block_id: 'ex1',
          item_id: 'i1',
          answer_json: '"reset"',
          is_checked: 1,
          is_correct: 0,
          client_event_at: '2026-12-16T11:10:00.000Z',
          deleted_at: '2026-12-16T11:10:00.000Z',
          client_event_id: '',
        },
      },
    )

    await new SupabaseConnector(client, 'https://ps.example').uploadData(database)

    expect(calls).toEqual([
      [
        'rpc',
        'fc_ebooks_record_answer_event',
        {
          p_ebook_id: 'b1',
          p_chapter_id: 'c1',
          p_revision_id: 'r1',
          p_exercise_version: 1,
          p_block_id: 'ex1',
          p_item_id: 'i1',
          p_answer_json: { selected: 'A' },
          p_is_checked: false,
          p_is_correct: null,
          p_client_event_at: '2026-12-16T11:00:00.000Z',
          p_deleted_at: null,
          p_client_event_id: 'ev-1',
        },
      ],
      [
        'rpc',
        'fc_ebooks_record_answer_event',
        {
          p_ebook_id: 'b1',
          p_chapter_id: 'c1',
          p_revision_id: 'r2',
          p_exercise_version: 2,
          p_block_id: 'ex1',
          p_item_id: 'i1',
          p_answer_json: ['go', 'went'],
          p_is_checked: true,
          p_is_correct: true,
          p_client_event_at: '2026-12-16T11:05:00.000Z',
          p_deleted_at: null,
          p_client_event_id: 'ev-2',
        },
      ],
      [
        'rpc',
        'fc_ebooks_record_answer_event',
        {
          p_ebook_id: 'b1',
          p_chapter_id: 'c1',
          p_revision_id: 'r3',
          p_exercise_version: 3,
          p_block_id: 'ex1',
          p_item_id: 'i1',
          p_answer_json: 'reset',
          p_is_checked: true,
          p_is_correct: false,
          p_client_event_at: '2026-12-16T11:10:00.000Z',
          p_deleted_at: '2026-12-16T11:10:00.000Z',
          p_client_event_id: 'legacy:2026-12-16T11:10:00.000Z:reset',
        },
      ],
    ])
    expect(complete).toHaveBeenCalledOnce()
  })

  it('drops permanently corrupted answer_json with code 22P02 so the upload queue keeps moving', async () => {
    const { client, calls } = fakeSupabase()
    const { database, complete } = fakeDatabase(
      [{ table: 'user_ebook_answers', id: 'u1:c1:ex1:i1:1', op: UpdateType.PUT }],
      {
        'u1:c1:ex1:i1:1': {
          ebook_id: 'b1',
          chapter_id: 'c1',
          revision_id: 'r1',
          exercise_version: 1,
          block_id: 'ex1',
          item_id: 'i1',
          answer_json: '{bad-json',
          is_checked: 0,
          is_correct: null,
          client_event_at: '2026-12-16T11:00:00.000Z',
          deleted_at: null,
        },
      },
    )

    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
    consoleError.mockRestore()

    expect(calls).toEqual([])
    expect(complete).toHaveBeenCalledOnce()
    expect(Object.fromEntries(takeUploadTally(database).rejected)).toEqual({
      user_ebook_answers: { count: 1, codes: ['22P02'] },
    })
  })

  it.each(['22023', '23503', '42501'])('drops permanently rejected ebook RPC responses (%s) and records the tally', async (code) => {
    const { client } = fakeSupabase({ error: { code, message: 'rejected' } })
    const { database, complete } = fakeDatabase(
      [{ table: 'user_ebook_library', id: 'u1:b1', op: UpdateType.PUT }],
      { 'u1:b1': { ebook_id: 'b1', added_at: '2026-12-16T08:00:00.000Z', deleted_at: null } },
    )

    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
    consoleError.mockRestore()

    expect(complete).toHaveBeenCalledOnce()
    expect(Object.fromEntries(takeUploadTally(database).rejected)).toEqual({
      user_ebook_library: { count: 1, codes: [code] },
    })
  })

  it.each(['08006', '57014', 'PGRST301'])('rethrows transient ebook RPC errors (%s) so PowerSync retries the transaction', async (code) => {
    const { client } = fakeSupabase({ error: { code, message: 'transient' } })
    const { database, complete } = fakeDatabase(
      [{ table: 'user_ebook_book_progress', id: 'u1:b1', op: UpdateType.PATCH }],
      { 'u1:b1': { ebook_id: 'b1', chapter_id: 'c1', page_id: 'p1', block_id: 'blk-1', read_at: '2026-12-16T08:00:00.000Z' } },
    )

    await expect(new SupabaseConnector(client, 'https://ps.example').uploadData(database)).rejects.toMatchObject({ code })
    expect(complete).not.toHaveBeenCalled()
    expect(hasUploadActivity(database)).toBe(false)
  })

  it.each(['conflict', 'duplicate'] as const)(
    'completes an answer upload the server answered with %s and rejects a bare id it cannot classify',
    async (status) => {
      const answerRow = {
        ebook_id: 'b1',
        chapter_id: 'c1',
        revision_id: 'r1',
        exercise_version: 1,
        block_id: 'ex1',
        item_id: 'i1',
        answer_json: '{"kind":"text","value":"old"}',
        is_checked: 0,
        is_correct: null,
        client_event_at: '2026-12-16T11:00:00.000Z',
        deleted_at: null,
        client_event_id: 'ev-old',
      }
      const settled = fakeSupabase({ data: { id: 'u1:c1:ex1:i1:1', status }, error: null })
      const first = fakeDatabase([{ table: 'user_ebook_answers', id: 'u1:c1:ex1:i1:1', op: UpdateType.PUT }], { 'u1:c1:ex1:i1:1': answerRow })
      await new SupabaseConnector(settled.client, 'https://ps.example').uploadData(first.database)
      expect(first.complete).toHaveBeenCalledOnce()
      expect(settled.calls[0]?.[2]).toMatchObject({ p_client_event_id: 'ev-old' })

      const bare = fakeSupabase({ data: 'u1:c1:ex1:i1:1', error: null })
      const second = fakeDatabase([], { 'u1:c1:ex1:i1:1': answerRow })
      await expect(applyEbookUpload(bare.client, second.database, { kind: 'saveEbookAnswer', answerId: 'u1:c1:ex1:i1:1' })).rejects.toThrow(
        'Unexpected fc_ebooks_record_answer_event result',
      )
    },
  )

  it('rejects unexpected empty return values directly in applyEbookUpload', async () => {
    const { client } = fakeSupabase({ data: null, error: null })
    const { database } = fakeDatabase([], {
      'u1:b1': { ebook_id: 'b1', added_at: '2026-12-16T08:00:00.000Z', deleted_at: null },
    })

    await expect(applyEbookUpload(client, database, { kind: 'saveEbookLibrary', libraryId: 'u1:b1' })).rejects.toThrow(
      'Unexpected fc_ebooks_upsert_library result',
    )
  })
})
