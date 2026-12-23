import { UpdateType, type AbstractPowerSyncDatabase, type CrudEntry } from '@powersync/web'
import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'

import { SupabaseConnector } from './supabase-connector'
import { hasUploadActivity, takeUploadTally } from './upload-tally'

type Result = { data?: unknown; error: { code?: string; message: string } | null }

function fakeSupabase(results: { rpc?: Result; table?: Result } = {}) {
  const calls: unknown[][] = []
  const tableResult = results.table ?? { error: null }
  const chain = {
    upsert: (row: unknown) => (calls.push(['upsert', row]), Promise.resolve(tableResult)),
    update: (patch: unknown) => ({ eq: (_c: string, id: string) => (calls.push(['update', patch, id]), Promise.resolve(tableResult)) }),
    delete: () => ({ eq: (_c: string, id: string) => (calls.push(['delete', id]), Promise.resolve(tableResult)) }),
  }
  const client = {
    from: (table: string) => (calls.push(['from', table]), chain),
    rpc: (name: string, params: unknown) => (calls.push(['rpc', name, params]), Promise.resolve(results.rpc ?? { data: 'applied', error: null })),
    auth: {
      getSession: () =>
        Promise.resolve({ data: { session: { access_token: 'jwt', expires_at: 1_800_000_000 } }, error: null }),
    },
  }
  return { client: client as unknown as SupabaseClient, calls }
}

function fakeDatabase(crud: Partial<CrudEntry>[], sessionRow: unknown = null) {
  const complete = vi.fn(() => Promise.resolve())
  const database = {
    getNextCrudTransaction: () => Promise.resolve({ crud, complete }),
    getOptional: () => Promise.resolve(sessionRow),
  }
  return { database: database as unknown as AbstractPowerSyncDatabase, complete }
}

const SESSION_ROW = {
  id: 's1',
  study_mode: 'new_learning',
  status: 'active',
  state_schema_version: 1,
  state: '{"position":0}',
  revision: 4,
  started_at: '2026-11-04T10:00:00.000Z',
}

describe('SupabaseConnector', () => {
  it('provides PowerSync credentials from the Supabase session', async () => {
    const { client } = fakeSupabase()
    const credentials = await new SupabaseConnector(client, 'https://ps.example').fetchCredentials()
    expect(credentials).toEqual({
      endpoint: 'https://ps.example',
      token: 'jwt',
      expiresAt: new Date(1_800_000_000 * 1000),
    })
  })

  it('uploads study sessions through fc_study_save_study_session with the latest local row', async () => {
    const { client, calls } = fakeSupabase()
    const { database, complete } = fakeDatabase([{ table: 'study_sessions', id: 's1', op: UpdateType.PATCH }], SESSION_ROW)
    await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
    expect(calls).toContainEqual([
      'rpc',
      'fc_study_save_study_session',
      {
        p_id: 's1',
        p_study_mode: 'new_learning',
        p_status: 'active',
        p_state_schema_version: 1,
        p_state: { position: 0 },
        p_revision: 4,
        p_started_at: '2026-11-04T10:00:00.000Z',
      },
    ])
    expect(complete).toHaveBeenCalledOnce()
  })

  it('saves the reading position through fc_stories_save_reading_position with the latest local row', async () => {
    const { client, calls } = fakeSupabase({ rpc: { data: 'stale', error: null } })
    const row = {
      story_id: 'st1',
      chapter_id: 'c2',
      paragraph_id: 'p9',
      char_offset: 120,
      paragraph_position: 9,
      ratio: 0.5,
      read_chapter_ids: '["c1"]',
      read_at: '2026-12-13T10:00:00.000Z',
    }
    const { database, complete } = fakeDatabase([{ table: 'user_story_progress', id: 'local-1', op: UpdateType.PUT }], row)
    await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
    expect(calls).toContainEqual([
      'rpc',
      'fc_stories_save_reading_position',
      {
        p_story_id: 'st1',
        p_chapter_id: 'c2',
        p_paragraph_id: 'p9',
        p_char_offset: 120,
        p_paragraph_position: 9,
        p_ratio: 0.5,
        p_read_chapter_ids: ['c1'],
        p_read_at: '2026-12-13T10:00:00.000Z',
      },
    ])
    expect(calls.some((call) => call[0] === 'from')).toBe(false)
    expect(complete).toHaveBeenCalledOnce()
  })

  it('uploads the place in a chapter through its merging RPC, not as a row', async () => {
    const { client, calls } = fakeSupabase({ rpc: { data: 'saved', error: null } })
    const row = { chapter_id: 'c2', paragraph_id: 'p9', char_offset: 120, paragraph_position: 9, ratio: 0.7, read_at: '2026-12-13T10:00:00.000Z' }
    const { database, complete } = fakeDatabase([{ table: 'user_chapter_progress', id: 'local-2', op: UpdateType.PUT }], row)
    await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
    expect(calls).toContainEqual([
      'rpc',
      'fc_stories_save_chapter_position',
      { p_chapter_id: 'c2', p_paragraph_id: 'p9', p_char_offset: 120, p_paragraph_position: 9, p_ratio: 0.7, p_read_at: '2026-12-13T10:00:00.000Z' },
    ])
    expect(calls.some((call) => call[0] === 'from')).toBe(false)
    expect(complete).toHaveBeenCalledOnce()
  })

  it('uploads a chapter reset with the time it was made, and keeps it queued while the server cannot be reached (STY-20)', async () => {
    const entry = { table: 'story_chapter_resets', id: 'r1', op: UpdateType.PUT, opData: { chapter_id: 'c2', reset_at: '2026-12-23T10:00:00.000Z' } }
    const sent = fakeSupabase({ rpc: { data: 'reset', error: null } })
    const online = fakeDatabase([entry])
    await new SupabaseConnector(sent.client, 'https://ps.example').uploadData(online.database)
    expect(sent.calls).toContainEqual(['rpc', 'fc_stories_reset_chapter_progress', { p_chapter_id: 'c2', p_reset_at: '2026-12-23T10:00:00.000Z' }])
    expect(online.complete).toHaveBeenCalledOnce()

    const failed = fakeSupabase({ rpc: { data: null, error: { message: 'Failed to fetch' } } })
    const offline = fakeDatabase([entry])
    await expect(new SupabaseConnector(failed.client, 'https://ps.example').uploadData(offline.database)).rejects.toThrow()
    expect(offline.complete).not.toHaveBeenCalled()
  })

  it('skips a reading position whose local row is gone', async () => {
    const { client, calls } = fakeSupabase()
    const { database, complete } = fakeDatabase([{ table: 'user_story_progress', id: 'local-1', op: UpdateType.PATCH }], null)
    await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
    expect(calls.some((call) => call[0] === 'rpc')).toBe(false)
    expect(complete).toHaveBeenCalledOnce()
  })

  it('treats a stale snapshot as handled (server copy wins on next sync)', async () => {
    const { client } = fakeSupabase({ rpc: { data: 'stale', error: null } })
    const { database, complete } = fakeDatabase([{ table: 'study_sessions', id: 's1', op: UpdateType.PUT }], SESSION_ROW)
    await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
    expect(complete).toHaveBeenCalledOnce()
  })

  it('keeps the transaction queued on transient errors so PowerSync retries', async () => {
    const { client } = fakeSupabase({ table: { error: { code: '08006', message: 'connection failure' } } })
    const { database, complete } = fakeDatabase([{ table: 'decks', id: 'd1', op: UpdateType.PUT, opData: { first_name: 'A' } }])
    await expect(new SupabaseConnector(client, 'https://ps.example').uploadData(database)).rejects.toMatchObject({ code: '08006' })
    expect(complete).not.toHaveBeenCalled()
  })

  it.each([
    ['a server error', { table: { error: { code: '08006', message: 'connection failure', details: 'row 1', hint: '' } } }, 'connection failure', '08006'],
    ['no answer', { rpc: { error: { code: '', message: 'TypeError: Failed to fetch', details: 'stack', hint: '' } } }, 'TypeError: Failed to fetch', ''],
  ])('rethrows %s as a real Error so PowerSync keeps its message and code', async (_case, results, message, code) => {
    const { client } = fakeSupabase(results)
    const entry = 'table' in results ? { table: 'decks', id: 'd1', op: UpdateType.PUT, opData: { first_name: 'A' } } : { table: 'study_sessions', id: 's1', op: UpdateType.PATCH }
    const { database } = fakeDatabase([entry], SESSION_ROW)
    const failure = await new SupabaseConnector(client, 'https://ps.example').uploadData(database).then(
      () => null,
      (error: unknown) => error,
    )
    expect(failure).toBeInstanceOf(Error)
    expect(failure).toMatchObject({ name: 'PostgrestError', message, code })
    expect(failure).not.toHaveProperty('details')
  })

  it('drops permanently rejected operations so the queue keeps moving', async () => {
    const { client } = fakeSupabase({ table: { error: { code: '23505', message: 'duplicate key' } } })
    const { database, complete } = fakeDatabase([{ table: 'decks', id: 'd1', op: UpdateType.PUT, opData: { first_name: 'A' } }])
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
    expect(complete).toHaveBeenCalledOnce()
    expect(consoleError).toHaveBeenCalled()
    consoleError.mockRestore()
  })

  describe('the tally for the sync report', () => {
    it('counts the accepted and refused changes of a completed transaction, but no device log', async () => {
      const { client } = fakeSupabase()
      const { database } = fakeDatabase([
        { table: 'decks', id: 'd1', op: UpdateType.PUT, opData: { first_name: 'A' } },
        { table: 'client_logs', id: 'log-1', op: UpdateType.PUT, opData: { level: 'info', context: '{}' } },
        { table: 'languages', id: 'l1', op: UpdateType.PUT, opData: {} },
      ])
      await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
      const tally = takeUploadTally(database)
      expect(Object.fromEntries(tally.uploaded)).toEqual({ decks: 1 })
      expect(tally.rejected.size).toBe(0)
    })

    it('counts a refused change with its code', async () => {
      const { client } = fakeSupabase({ table: { error: { code: '23505', message: 'duplicate key' } } })
      const { database } = fakeDatabase([{ table: 'decks', id: 'd1', op: UpdateType.PUT, opData: { first_name: 'A' } }])
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
      consoleError.mockRestore()
      expect(Object.fromEntries(takeUploadTally(database).rejected)).toEqual({ decks: { count: 1, codes: ['23505'] } })
    })

    it('counts nothing of a transaction PowerSync will retry', async () => {
      const { client } = fakeSupabase({ table: { error: { code: '08006', message: 'connection failure' } } })
      const { database } = fakeDatabase([{ table: 'decks', id: 'd1', op: UpdateType.PUT, opData: { first_name: 'A' } }])
      await expect(new SupabaseConnector(client, 'https://ps.example').uploadData(database)).rejects.toMatchObject({ code: '08006' })
      expect(hasUploadActivity(database)).toBe(false)
    })
  })

  describe('device logs', () => {
    const logEntry = (index: number): Partial<CrudEntry> => ({ table: 'client_logs', id: `log-${index}`, op: UpdateType.PUT, opData: { level: 'info', context: '{}' } })

    it('sends the logs of a transaction in one RPC call, next to the learner changes', async () => {
      const { client, calls } = fakeSupabase()
      const { database, complete } = fakeDatabase([logEntry(1), { table: 'decks', id: 'd1', op: UpdateType.PUT, opData: { first_name: 'A' } }, logEntry(2)])
      await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
      const rpcCalls = calls.filter(([kind]) => kind === 'rpc')
      expect(rpcCalls).toHaveLength(1)
      expect(rpcCalls[0]).toEqual(['rpc', 'fc_admin_submit_client_logs', { entries: [{ id: 'log-1', level: 'info', context: {} }, { id: 'log-2', level: 'info', context: {} }] }])
      expect(calls).toContainEqual(['upsert', { id: 'd1', first_name: 'A' }])
      expect(complete).toHaveBeenCalledOnce()
    })

    it('splits more than 100 logs into several calls', async () => {
      const { client, calls } = fakeSupabase()
      const { database } = fakeDatabase(Array.from({ length: 230 }, (_, index) => logEntry(index)))
      await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
      const sizes = calls.filter(([kind]) => kind === 'rpc').map(([, , params]) => (params as { entries: unknown[] }).entries.length)
      expect(sizes).toEqual([100, 100, 30])
    })

    it.each(['23514', '54000', 'PGRST202'])('drops a batch the server answered with %s, so the queue keeps moving', async (code) => {
      const { client } = fakeSupabase({ rpc: { error: { code, message: 'refused' } } })
      const { database, complete } = fakeDatabase([logEntry(1)])
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
      expect(complete).toHaveBeenCalledOnce()
      expect(consoleError).toHaveBeenCalled()
      consoleError.mockRestore()
    })

    it.each(['', 'PGRST301', '42501'])('keeps the transaction queued when there was no answer or the token failed (%j)', async (code) => {
      const { client } = fakeSupabase({ rpc: { error: { code, message: 'failed' } } })
      const { database, complete } = fakeDatabase([logEntry(1)])
      await expect(new SupabaseConnector(client, 'https://ps.example').uploadData(database)).rejects.toMatchObject({ code })
      expect(complete).not.toHaveBeenCalled()
    })
  })
})

describe('SupabaseConnector exam uploads (docs/architecture/offline-sync.md step 4)', () => {
  const ATTEMPT = {
    id: 'a1',
    version_id: 'v1',
    mode: 'mock',
    skill: null,
    status: 'submitted',
    started_at: '2026-11-12T08:00:00.000Z',
    deadline_at: '2026-11-12T08:02:00.000Z',
    submitted_at: '2026-11-12T08:01:00.000Z',
    last_activity_at: '2026-11-12T08:01:00.000Z',
    assignment_id: 'as1',
  }
  const ANSWERS = [
    { question_ref: 'q1', answer: '1', time_ms: 4000, checked_at: null, is_correct: null, saved_at: '2026-11-12T08:00:10.000Z' },
    { question_ref: 'q2', answer: '"Seoul"', time_ms: 3000, checked_at: '2026-11-12T08:00:20.000Z', is_correct: 1, saved_at: '2026-11-12T08:00:20.000Z' },
  ]
  const RESULT = { total_score: 5, max_score: 5, correct_count: 2, answered_count: 2, question_count: 2, level: 2, duration_ms: 60000, section_scores: '[{"skill":"listening"}]', detail: '[]', graded_at: '2026-11-12T08:01:00.000Z' }

  function examDatabase(crud: Partial<CrudEntry>[], rows: { attempt?: unknown; answers?: unknown[]; result?: unknown; mark?: unknown }) {
    const complete = vi.fn(() => Promise.resolve())
    const database = {
      getNextCrudTransaction: () => Promise.resolve({ crud, complete }),
      getOptional: (sql: string) =>
        Promise.resolve(sql.includes('FROM exam_attempts') ? (rows.attempt ?? null) : sql.includes('FROM exam_results') ? (rows.result ?? null) : (rows.mark ?? null)),
      getAll: () => Promise.resolve(rows.answers ?? []),
    }
    return { database: database as unknown as AbstractPowerSyncDatabase, complete }
  }

  it('sends a whole attempt once per transaction, answers and result decoded', async () => {
    const { client, calls } = fakeSupabase({ rpc: { data: 'saved', error: null } })
    const { database, complete } = examDatabase(
      [
        { table: 'exam_attempt_answers', id: 'a1:q1', op: UpdateType.PATCH },
        { table: 'exam_attempts', id: 'a1', op: UpdateType.PATCH },
        { table: 'exam_results', id: 'a1', op: UpdateType.PUT },
      ],
      { attempt: ATTEMPT, answers: ANSWERS, result: RESULT },
    )
    await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
    const rpcCalls = calls.filter((call) => call[0] === 'rpc')
    expect(rpcCalls).toEqual([
      [
        'rpc',
        'fc_exams_save_attempt',
        {
          p_attempt: {
            ...ATTEMPT,
            settings: null,
            answers: [
              { ...ANSWERS[0], answer: 1, is_correct: null },
              { ...ANSWERS[1], answer: 'Seoul', is_correct: true },
            ],
            result: { ...RESULT, section_scores: [{ skill: 'listening' }], detail: [] },
          },
        },
      ],
    ])
    expect(complete).toHaveBeenCalledOnce()
  })

  it('sends the settings of an attempt decoded and its time used as a number', async () => {
    const { client, calls } = fakeSupabase({ rpc: { data: 'saved', error: null } })
    const settings = { timed: true, auto_submit: false, check_each: false, strict_audio: false }
    const { database } = examDatabase([{ table: 'exam_attempts', id: 'a1', op: UpdateType.PATCH }], {
      attempt: { ...ATTEMPT, mode: 'practice', settings: JSON.stringify(settings), active_ms: 12000 },
      answers: [],
    })
    await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
    const sent = calls.find((call) => call[0] === 'rpc')?.[2] as { p_attempt: Record<string, unknown> }
    expect(sent.p_attempt.settings).toEqual(settings)
    expect(sent.p_attempt.active_ms).toBe(12000)
  })

  it('sends no settings for an attempt made before them or with an unreadable value', async () => {
    const { client, calls } = fakeSupabase({ rpc: { data: 'saved', error: null } })
    const { database } = examDatabase(
      [
        { table: 'exam_attempts', id: 'a1', op: UpdateType.PATCH },
        { table: 'exam_attempts', id: 'a2', op: UpdateType.PATCH },
      ],
      { attempt: { ...ATTEMPT, settings: '{not json', active_ms: 0 }, answers: [] },
    )
    await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
    const sent = calls.filter((call) => call[0] === 'rpc').map((call) => (call[2] as { p_attempt: Record<string, unknown> }).p_attempt.settings)
    expect(sent.every((value) => value === null)).toBe(true)
  })

  it('reports every exam row rejected when the shared RPC rejects the attempt', async () => {
    const { client, calls } = fakeSupabase({ rpc: { error: { code: '23514', message: 'Invalid exam attempt' } } })
    const { database, complete } = examDatabase(
      [
        { table: 'exam_attempts', id: 'a1', op: UpdateType.PATCH },
        { table: 'exam_attempt_answers', id: 'a1:q1', op: UpdateType.PATCH },
        { table: 'exam_results', id: 'a1', op: UpdateType.PUT },
      ],
      { attempt: ATTEMPT, answers: ANSWERS, result: RESULT },
    )
    await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
    expect(calls.filter((call) => call[0] === 'rpc')).toHaveLength(1)
    expect(complete).toHaveBeenCalledOnce()
    const tally = takeUploadTally(database)
    expect(Object.fromEntries(tally.uploaded)).toEqual({})
    expect(Object.fromEntries(tally.rejected)).toEqual({
      exam_attempts: { count: 1, codes: ['23514'] },
      exam_attempt_answers: { count: 1, codes: ['23514'] },
      exam_results: { count: 1, codes: ['23514'] },
    })
  })

  it('counts each exam row by the answer its own attempt got: one attempt rejected, another saved, in one transaction', async () => {
    const rpc = vi.fn((_name: string, params: { p_attempt: { id: string } }) =>
      Promise.resolve(params.p_attempt.id === 'a1' ? { data: null, error: { code: '23514', message: 'Invalid exam attempt' } } : { data: 'saved', error: null }),
    )
    const complete = vi.fn(() => Promise.resolve())
    const database = {
      getNextCrudTransaction: () =>
        Promise.resolve({
          complete,
          crud: [
            { table: 'exam_attempts', id: 'a1', op: UpdateType.PATCH },
            { table: 'exam_attempts', id: 'a2', op: UpdateType.PATCH },
            { table: 'exam_attempt_answers', id: 'a1:q1', op: UpdateType.PATCH },
            { table: 'exam_attempt_answers', id: 'a2:q1', op: UpdateType.PATCH },
            { table: 'exam_results', id: 'a2', op: UpdateType.PUT },
          ],
        }),
      getOptional: (sql: string, [id]: string[]) => Promise.resolve(sql.includes('FROM exam_attempts') ? { ...ATTEMPT, id } : null),
      getAll: () => Promise.resolve([]),
    } as unknown as AbstractPowerSyncDatabase
    await new SupabaseConnector({ rpc } as unknown as SupabaseClient, 'https://ps.example').uploadData(database)
    expect(rpc).toHaveBeenCalledTimes(2)
    const tally = takeUploadTally(database)
    expect(Object.fromEntries(tally.uploaded)).toEqual({ exam_attempts: 1, exam_attempt_answers: 1, exam_results: 1 })
    expect(Object.fromEntries(tally.rejected)).toEqual({
      exam_attempts: { count: 1, codes: ['23514'] },
      exam_attempt_answers: { count: 1, codes: ['23514'] },
    })
  })

  it('takes deferred and closed as answers, not errors', async () => {
    for (const data of ['deferred', 'closed']) {
      const { client } = fakeSupabase({ rpc: { data, error: null } })
      const { database, complete } = examDatabase([{ table: 'exam_attempts', id: 'a1', op: UpdateType.PUT }], { attempt: { ...ATTEMPT, status: 'in_progress', submitted_at: null } })
      await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
      expect(complete).toHaveBeenCalledOnce()
    }
  })

  it('discards a given-up attempt, and an attempt the server never had is already done', async () => {
    const { client, calls } = fakeSupabase({ rpc: { error: { code: '22023', message: 'unknown attempt' } } })
    const { database, complete } = examDatabase(
      [
        { table: 'exam_attempt_answers', id: 'a1:q1', op: UpdateType.DELETE },
        { table: 'exam_attempts', id: 'a1', op: UpdateType.DELETE },
      ],
      {},
    )
    await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
    expect(calls.filter((call) => call[0] === 'rpc')).toEqual([['rpc', 'fc_exams_discard_attempt', { p_attempt: 'a1' }]])
    expect(complete).toHaveBeenCalledOnce()
  })

  it('sends the latest mark, and clears it on the server once it is gone locally', async () => {
    const { client, calls } = fakeSupabase({ rpc: { data: null, error: null } })
    const kept = examDatabase([{ table: 'exam_question_marks', id: 'u1:v1:q2', op: UpdateType.PATCH }], { mark: { version_id: 'v1', question_ref: 'q2', bookmarked: 1, note: 'again' } })
    await new SupabaseConnector(client, 'https://ps.example').uploadData(kept.database)
    const gone = examDatabase([{ table: 'exam_question_marks', id: 'u1:v1:q2', op: UpdateType.DELETE }], {})
    await new SupabaseConnector(client, 'https://ps.example').uploadData(gone.database)
    expect(calls.filter((call) => call[0] === 'rpc')).toEqual([
      ['rpc', 'fc_exams_set_mark', { p_version: 'v1', p_question_ref: 'q2', p_bookmarked: true, p_note: 'again' }],
      ['rpc', 'fc_exams_set_mark', { p_version: 'v1', p_question_ref: 'q2', p_bookmarked: false, p_note: '' }],
    ])
  })

  it('decodes valid audio_positions JSON and omits malformed values without stalling uploads', async () => {
    const valid = fakeSupabase({ rpc: { data: 'saved', error: null } })
    const validDb = examDatabase([{ table: 'exam_attempts', id: 'a1', op: UpdateType.PATCH }], {
      attempt: { id: 'a1', status: 'in_progress', last_question_ref: 'q2', audio_positions: '{"m1":42.5,"bad":-3}' },
    })
    await new SupabaseConnector(valid.client, 'https://ps.example').uploadData(validDb.database)
    const validRpc = valid.calls.find((call) => call[0] === 'rpc')
    expect(validRpc?.[2]).toMatchObject({ p_attempt: { last_question_ref: 'q2', audio_positions: { m1: 42.5 } } })

    const broken = fakeSupabase({ rpc: { data: 'saved', error: null } })
    const brokenDb = examDatabase([{ table: 'exam_attempts', id: 'a1', op: UpdateType.PATCH }], {
      attempt: { id: 'a1', status: 'in_progress', audio_positions: '{broken-json' },
    })
    await new SupabaseConnector(broken.client, 'https://ps.example').uploadData(brokenDb.database)
    const brokenRpc = broken.calls.find((call) => call[0] === 'rpc')
    const brokenPayload = (brokenRpc?.[2] as { p_attempt: Record<string, unknown> } | undefined)?.p_attempt ?? {}
    expect('audio_positions' in brokenPayload).toBe(false)
    expect(brokenDb.complete).toHaveBeenCalledOnce()

    const allBad = fakeSupabase({ rpc: { data: 'saved', error: null } })
    const allBadDb = examDatabase([{ table: 'exam_attempts', id: 'a1', op: UpdateType.PATCH }], {
      attempt: { id: 'a1', status: 'in_progress', audio_positions: '{"m1":-5,"m\\u0000":10}' },
    })
    await new SupabaseConnector(allBad.client, 'https://ps.example').uploadData(allBadDb.database)
    const allBadRpc = allBad.calls.find((call) => call[0] === 'rpc')
    const allBadPayload = (allBadRpc?.[2] as { p_attempt: Record<string, unknown> } | undefined)?.p_attempt ?? {}
    expect('audio_positions' in allBadPayload).toBe(false)
  })

  describe('support chat marks', () => {
    const supportEntry = (index: number): Partial<CrudEntry> => ({
      table: 'support_marks',
      id: `sm-${index}`,
      op: UpdateType.PUT,
      opData: { op: 'read', through: '2026-11-25T08:00:00.000Z' },
    })

    it('sends the marks of a transaction in one RPC call, in batches of 100', async () => {
      const { client, calls } = fakeSupabase()
      const { database, complete } = fakeDatabase(Array.from({ length: 230 }, (_, index) => supportEntry(index)))
      await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
      const sizes = calls.filter(([kind]) => kind === 'rpc').map(([, name, params]) => [name, (params as { p_marks: unknown[] }).p_marks.length])
      expect(sizes).toEqual([['fc_support_apply_marks', 100], ['fc_support_apply_marks', 100], ['fc_support_apply_marks', 30]])
      expect(complete).toHaveBeenCalledOnce()
    })

    it('counts no mark in the sync report tally, and drops a batch the server refused for good', async () => {
      const { client } = fakeSupabase({ rpc: { error: { code: '22023', message: 'refused' } } })
      const { database, complete } = fakeDatabase([supportEntry(1)])
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
      expect(complete).toHaveBeenCalledOnce()
      expect(Object.fromEntries(takeUploadTally(database).uploaded)).toEqual({})
      consoleError.mockRestore()
    })
  })

  describe('review reminder receipts', () => {
    const receiptEntry = (index: number): Partial<CrudEntry> => ({
      table: 'srs_reminder_receipts_queue',
      id: `r-${index}`,
      op: UpdateType.PUT,
      opData: { kind: 'opened', at: '2026-12-18T08:00:00.000Z', notification_id: `n-${index}` },
    })

    it('records each receipt with its own RPC call and counts none in the sync report', async () => {
      const { client, calls } = fakeSupabase({ rpc: { data: 'recorded', error: null } })
      const { database, complete } = fakeDatabase([receiptEntry(1), receiptEntry(2)])
      await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
      const rpcCalls = calls.filter(([kind]) => kind === 'rpc').map(([, name, params]) => [name, (params as { p_notification_id: string }).p_notification_id])
      expect(rpcCalls).toEqual([['fc_srs_record_reminder_receipt', 'n-1'], ['fc_srs_record_reminder_receipt', 'n-2']])
      expect(complete).toHaveBeenCalledOnce()
      expect(Object.fromEntries(takeUploadTally(database).uploaded)).toEqual({})
    })

    it('drops a receipt the server refused for good and keeps the queue moving', async () => {
      const { client } = fakeSupabase({ rpc: { error: { code: '22023', message: 'refused' } } })
      const { database, complete } = fakeDatabase([receiptEntry(1)])
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
      expect(complete).toHaveBeenCalledOnce()
      consoleError.mockRestore()
    })
  })

  describe('inbox marks', () => {
    const markEntry = (index: number): Partial<CrudEntry> => ({
      table: 'notification_marks',
      id: `mark-${index}`,
      op: UpdateType.PUT,
      opData: { op: 'read', notification_id: `n-${index}`, at: '2026-11-23T08:00:00.000Z' },
    })

    it('sends the marks of a transaction in one RPC call, next to the learner changes', async () => {
      const { client, calls } = fakeSupabase()
      const { database, complete } = fakeDatabase([markEntry(1), { table: 'decks', id: 'd1', op: UpdateType.PUT, opData: { first_name: 'A' } }, markEntry(2)])
      await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
      const rpcCalls = calls.filter(([kind]) => kind === 'rpc')
      expect(rpcCalls).toEqual([
        ['rpc', 'fc_notifications_apply_marks', { p_marks: [
          { op: 'read', id: 'n-1', at: '2026-11-23T08:00:00.000Z' },
          { op: 'read', id: 'n-2', at: '2026-11-23T08:00:00.000Z' },
        ] }],
      ])
      expect(calls).toContainEqual(['upsert', { id: 'd1', first_name: 'A' }])
      expect(complete).toHaveBeenCalledOnce()
    })

    it('splits more than 500 marks into several calls', async () => {
      const { client, calls } = fakeSupabase()
      const { database } = fakeDatabase(Array.from({ length: 1100 }, (_, index) => markEntry(index)))
      await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
      const sizes = calls.filter(([kind]) => kind === 'rpc').map(([, , params]) => (params as { p_marks: unknown[] }).p_marks.length)
      expect(sizes).toEqual([500, 500, 100])
    })

    it('counts no mark in the sync report tally', async () => {
      const { client } = fakeSupabase()
      const { database } = fakeDatabase([markEntry(1)])
      await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
      expect(Object.fromEntries(takeUploadTally(database).uploaded)).toEqual({})
    })

    it('drops a batch the server answered with a permanent error, so the queue keeps moving', async () => {
      const { client } = fakeSupabase({ rpc: { error: { code: '22023', message: 'refused' } } })
      const { database, complete } = fakeDatabase([markEntry(1)])
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      await new SupabaseConnector(client, 'https://ps.example').uploadData(database)
      expect(complete).toHaveBeenCalledOnce()
      consoleError.mockRestore()
    })

    it.each(['', 'PGRST301', '42501'])('keeps the transaction queued when there was no answer or the token failed (%j)', async (code) => {
      const { client } = fakeSupabase({ rpc: { error: { code, message: 'failed' } } })
      const { database, complete } = fakeDatabase([markEntry(1)])
      await expect(new SupabaseConnector(client, 'https://ps.example').uploadData(database)).rejects.toMatchObject({ code })
      expect(complete).not.toHaveBeenCalled()
    })
  })
})
