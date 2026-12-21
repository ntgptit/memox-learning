// @vitest-environment jsdom
import type { SupabaseClient } from '@supabase/supabase-js'
import type { EbookChapterDocument } from '@memox/ebook-templates/schema'
import { act, renderHook, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { IntlProvider } from 'react-intl'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { MESSAGES } from '@/l10n/messages'
import { resetToasts, useToasts } from '@/shared/hooks/use-toast'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'
import type { StoredEbookAnswerRow } from '../domain/ebook-progress'

import { useEbookAnswers } from './use-ebook-answers'

const DOC: EbookChapterDocument = {
  schemaVersion: 1,
  templateKey: 'korean-general/book-1',
  pages: [
    {
      pageId: 'p1',
      pageOrder: 1,
      pageLabel: '1',
      pageKind: 'practice-page',
      blocks: [
        {
          blockId: 'blk-fill',
          kind: 'exercise-fill',
          exerciseVersion: 1,
          payload: {
            items: [{ itemId: 'item-1', acceptedAnswers: ['한국어'] }],
          },
        },
        {
          blockId: 'blk-choice',
          kind: 'exercise-choice',
          exerciseVersion: 2,
          payload: {
            items: [
              {
                itemId: 'c1',
                options: [
                  { optionId: 'o1', label: 'O' },
                  { optionId: 'o2', label: 'X' },
                ],
                correctOptionIds: ['o1'],
              },
              {
                itemId: 'c2',
                options: [
                  { optionId: 'o3', label: 'O' },
                  { optionId: 'o4', label: 'X' },
                ],
                correctOptionIds: ['o3'],
              },
            ],
          },
        },
      ],
    },
  ],
}

function IntlWrapper({ children }: { children: ReactNode }) {
  return createElement(IntlProvider, { locale: 'vi', messages: MESSAGES.vi }, children)
}

function createMockDb(): LocalDatabase & SqliteTestDatabase {
  const db = new SqliteTestDatabase(localSchemaSql())
  return Object.assign(db, {
    onChangeWithCallback: () => () => undefined,
  }) as unknown as LocalDatabase & SqliteTestDatabase
}

function createMockSupabase(impl?: (fn: string, params: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>) {
  const rpc = vi.fn(
    impl ??
      (async (_fn: string, params: Record<string, unknown>) => ({
        data: {
          id: `u1:${String(params.p_chapter_id)}:${String(params.p_block_id)}:${String(params.p_item_id)}:${String(params.p_exercise_version)}`,
          status: 'accepted',
        },
        error: null,
      })),
  )
  return { rpc, client: { rpc } as unknown as SupabaseClient }
}

afterEach(() => {
  vi.useRealTimers()
  resetToasts()
})

describe('useEbookAnswers', () => {
  it('debounces 5 Hangul text keystrokes into 1 persistence write and flushes immediately on onCheckBlock', async () => {
    vi.useFakeTimers()
    const db = createMockDb()
    const writeSpy = vi.spyOn(db, 'writeTransaction')

    const { result } = renderHook(
      () =>
        useEbookAnswers({
          database: db,
          userId: 'u1',
          ebookId: 'eb1',
          chapterId: 'ch1',
          revisionId: 'rev1',
          document: DOC,
          storedAnswerRows: [],
          supabaseClient: null,
        }),
      { wrapper: IntlWrapper },
    )

    act(() => {
      result.current.onAnswerChange({ blockId: 'blk-fill', itemId: 'item-1', exerciseVersion: 1 }, { kind: 'text', value: 'ㅎ' })
      result.current.onAnswerChange({ blockId: 'blk-fill', itemId: 'item-1', exerciseVersion: 1 }, { kind: 'text', value: '하' })
      result.current.onAnswerChange({ blockId: 'blk-fill', itemId: 'item-1', exerciseVersion: 1 }, { kind: 'text', value: '한' })
      result.current.onAnswerChange({ blockId: 'blk-fill', itemId: 'item-1', exerciseVersion: 1 }, { kind: 'text', value: '한국' })
      result.current.onAnswerChange({ blockId: 'blk-fill', itemId: 'item-1', exerciseVersion: 1 }, { kind: 'text', value: '한국어' })
    })

    expect(result.current.answers['blk-fill:item-1']?.value).toEqual({ kind: 'text', value: '한국어' })
    expect(writeSpy).toHaveBeenCalledTimes(0)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(350)
    })

    expect(writeSpy).toHaveBeenCalledTimes(1)
    const afterDebounce = await db.getOptional<{ answer_json: string; is_checked: number }>(
      'SELECT answer_json, is_checked FROM user_ebook_answers WHERE id = ?',
      ['u1:ch1:blk-fill:item-1:1'],
    )
    expect(JSON.parse(afterDebounce?.answer_json ?? '{}')).toEqual({ kind: 'text', value: '한국어' })
    expect(afterDebounce?.is_checked).toBe(0)

    writeSpy.mockClear()
    act(() => {
      result.current.onAnswerChange({ blockId: 'blk-fill', itemId: 'item-1', exerciseVersion: 1 }, { kind: 'text', value: '한' })
      result.current.onAnswerChange({ blockId: 'blk-fill', itemId: 'item-1', exerciseVersion: 1 }, { kind: 'text', value: '한국어' })
      result.current.onCheckBlock({ blockId: 'blk-fill', exerciseVersion: 1 })
    })

    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
      await Promise.resolve()
    })

    const afterCheck = await db.getOptional<{ answer_json: string; is_checked: number; is_correct: number | null }>(
      'SELECT answer_json, is_checked, is_correct FROM user_ebook_answers WHERE id = ?',
      ['u1:ch1:blk-fill:item-1:1'],
    )
    expect(afterCheck?.is_checked).toBe(1)
    expect(afterCheck?.is_correct).toBe(1)
    expect(JSON.parse(afterCheck?.answer_json ?? '{}')).toEqual({ kind: 'text', value: '한국어' })
  })

  it('survives PowerSync checkpoint wipe in online mode and calls fc_ebooks_record_answer_event RPC', async () => {
    const db = createMockDb()
    const supa = createMockSupabase()

    const { result, rerender } = renderHook(
      ({ rows }: { rows: StoredEbookAnswerRow[] }) =>
        useEbookAnswers({
          database: db,
          userId: 'u1',
          ebookId: 'eb1',
          chapterId: 'ch1',
          revisionId: 'rev1',
          document: DOC,
          storedAnswerRows: rows,
          offlineStatus: 'online',
          supabaseClient: supa.client,
        }),
      { initialProps: { rows: [] as StoredEbookAnswerRow[] }, wrapper: IntlWrapper },
    )

    act(() => {
      result.current.onAnswerChange({ blockId: 'blk-choice', itemId: 'c1', exerciseVersion: 2 }, { kind: 'choice', optionIds: ['o1'] })
    })

    await waitFor(() => {
      expect(supa.rpc).toHaveBeenCalledWith(
        'fc_ebooks_record_answer_event',
        expect.objectContaining({
          p_block_id: 'blk-choice',
          p_item_id: 'c1',
          p_exercise_version: 2,
          p_answer_json: { kind: 'choice', optionIds: ['o1'] },
          p_is_checked: false,
          p_deleted_at: null,
          p_client_event_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
        }),
      )
    })

    const echoTs = new Date(Date.now() - 1000).toISOString()
    rerender({
      rows: [
        {
          blockId: 'blk-choice',
          itemId: 'c1',
          exerciseVersion: 2,
          answerJson: JSON.stringify({ kind: 'choice', optionIds: ['o1'] }),
          isChecked: false,
          clientEventAt: echoTs,
          deletedAt: null,
        },
      ],
    })
    expect(result.current.answers['blk-choice:c1']?.value).toEqual({ kind: 'choice', optionIds: ['o1'] })

    rerender({ rows: [] })
    expect(result.current.answers['blk-choice:c1']?.value).toEqual({ kind: 'choice', optionIds: ['o1'] })

    const newerRemoteTs = new Date(Date.now() + 60_000).toISOString()
    rerender({
      rows: [
        {
          blockId: 'blk-choice',
          itemId: 'c1',
          exerciseVersion: 2,
          answerJson: JSON.stringify({ kind: 'choice', optionIds: ['o2'] }),
          isChecked: true,
          clientEventAt: newerRemoteTs,
          deletedAt: null,
        },
      ],
    })
    expect(result.current.answers['blk-choice:c1']).toEqual({
      value: { kind: 'choice', optionIds: ['o2'] },
      exerciseVersion: 2,
      checked: true,
      outdated: false,
    })
  })

  it('persists Check and Reset via RPC only, without a second upload through SQLite, when the answer exists only in the online snapshot', async () => {
    const db = createMockDb()
    const supa = createMockSupabase()
    const onlineOnlyRows: StoredEbookAnswerRow[] = [
      {
        blockId: 'blk-choice',
        itemId: 'c1',
        exerciseVersion: 2,
        answerJson: JSON.stringify({ kind: 'choice', optionIds: ['o1'] }),
        isChecked: false,
        clientEventAt: '2026-12-15T10:00:00.000+00:00',
        deletedAt: null,
      },
    ]

    const { result } = renderHook(
      () =>
        useEbookAnswers({
          database: db,
          userId: 'u1',
          ebookId: 'eb1',
          chapterId: 'ch1',
          revisionId: 'rev1',
          document: DOC,
          storedAnswerRows: onlineOnlyRows,
          offlineStatus: 'online',
          supabaseClient: supa.client,
        }),
      { wrapper: IntlWrapper },
    )

    act(() => {
      result.current.onCheckBlock({ blockId: 'blk-choice', exerciseVersion: 2 })
    })

    await waitFor(async () => {
      expect(supa.rpc).toHaveBeenCalledWith(
        'fc_ebooks_record_answer_event',
        expect.objectContaining({
          p_block_id: 'blk-choice',
          p_item_id: 'c1',
          p_is_checked: true,
          p_is_correct: true,
          p_deleted_at: null,
        }),
      )
    })
    expect(result.current.answers['blk-choice:c1']?.checked).toBe(true)

    act(() => {
      result.current.onResetBlockImmediate({ blockId: 'blk-choice', exerciseVersion: 2 })
    })

    expect(result.current.answers['blk-choice:c1']).toBeUndefined()

    await waitFor(async () => {
      const resetCall = supa.rpc.mock.calls.find(
        ([name, params]) => name === 'fc_ebooks_record_answer_event' && (params as Record<string, unknown>).p_deleted_at !== null,
      )
      expect(resetCall).toBeDefined()
    })
    const localRows = await db.getAll<{ id: string }>('SELECT id FROM user_ebook_answers')
    expect(localRows).toEqual([])
  })

  it('keeps the checked answers on this device when the server call fails, so PowerSync uploads them later', async () => {
    const db = createMockDb()
    const supa = createMockSupabase(async () => ({ data: null, error: new Error('network down') }))
    const { result } = renderHook(
      () =>
        useEbookAnswers({
          database: db,
          userId: 'u1',
          ebookId: 'eb1',
          chapterId: 'ch1',
          revisionId: 'rev1',
          document: DOC,
          storedAnswerRows: [],
          offlineStatus: 'online',
          supabaseClient: supa.client,
        }),
      { wrapper: IntlWrapper },
    )
    act(() => {
      result.current.onAnswerChange({ blockId: 'blk-choice', itemId: 'c1', exerciseVersion: 2 }, { kind: 'choice', optionIds: ['o1'] })
    })
    act(() => {
      result.current.onCheckBlock({ blockId: 'blk-choice', exerciseVersion: 2 })
    })
    await waitFor(async () => {
      const row = await db.getOptional<{ is_checked: number; is_correct: number | null }>(
        'SELECT is_checked, is_correct FROM user_ebook_answers WHERE id = ?',
        ['u1:ch1:blk-choice:c1:2'],
      )
      expect(row).toEqual({ is_checked: 1, is_correct: 1 })
    })
    expect(result.current.answers['blk-choice:c1']?.checked).toBe(true)
  })

  it('unlocks the items again (checked: false, value kept) when neither the server nor the device can save the check', async () => {
    const supa = createMockSupabase(async () => ({ data: null, error: new Error('rejected') }))
    const { result } = renderHook(
      () =>
        useEbookAnswers({
          database: null,
          userId: 'u1',
          ebookId: 'eb1',
          chapterId: 'ch1',
          revisionId: 'rev1',
          document: DOC,
          storedAnswerRows: [],
          offlineStatus: 'online',
          supabaseClient: supa.client,
        }),
      { wrapper: IntlWrapper },
    )
    act(() => {
      result.current.onAnswerChange({ blockId: 'blk-choice', itemId: 'c1', exerciseVersion: 2 }, { kind: 'choice', optionIds: ['o2'] })
    })
    act(() => {
      result.current.onCheckBlock({ blockId: 'blk-choice', exerciseVersion: 2 })
    })
    expect(result.current.answers['blk-choice:c1']?.checked).toBe(true)
    await waitFor(() => {
      expect(result.current.answers['blk-choice:c1']?.checked).toBe(false)
    })
    expect(result.current.answers['blk-choice:c1']?.value).toEqual({ kind: 'choice', optionIds: ['o2'] })
  })

  it('never marks an empty item as checked and ignores session answers of an older exercise version', () => {
    const { result } = renderHook(
      () =>
        useEbookAnswers({
          database: null,
          userId: 'u1',
          ebookId: 'eb1',
          chapterId: 'ch1',
          revisionId: 'rev1',
          document: DOC,
          storedAnswerRows: [],
          offlineStatus: 'offline',
          supabaseClient: null,
        }),
      { wrapper: IntlWrapper },
    )
    act(() => {
      result.current.onAnswerChange({ blockId: 'blk-fill', itemId: 'item-1', exerciseVersion: 1 }, { kind: 'text', value: '   ' })
      result.current.onAnswerChange({ blockId: 'blk-choice', itemId: 'c1', exerciseVersion: 1 }, { kind: 'choice', optionIds: ['o1'] })
    })
    act(() => {
      result.current.onCheckBlock({ blockId: 'blk-fill', exerciseVersion: 1 })
    })
    expect(result.current.answers['blk-fill:item-1']?.checked).toBe(false)
    expect(result.current.answers['blk-choice:c1']).toBeUndefined()
  })

  it('increments clientEventAt monotonically past future-skewed stored timestamps', async () => {
    const db = createMockDb()
    const supa = createMockSupabase()
    const futureSkewedIso = '2099-01-01T00:00:00.100+00:00'

    const { result } = renderHook(
      () =>
        useEbookAnswers({
          database: db,
          userId: 'u1',
          ebookId: 'eb1',
          chapterId: 'ch1',
          revisionId: 'rev1',
          document: DOC,
          storedAnswerRows: [
            {
              blockId: 'blk-choice',
              itemId: 'c1',
              exerciseVersion: 2,
              answerJson: JSON.stringify({ kind: 'choice', optionIds: ['o1'] }),
              isChecked: false,
              clientEventAt: futureSkewedIso,
              deletedAt: null,
            },
          ],
          offlineStatus: 'online',
          supabaseClient: supa.client,
        }),
      { wrapper: IntlWrapper },
    )

    act(() => {
      result.current.onAnswerChange({ blockId: 'blk-choice', itemId: 'c1', exerciseVersion: 2 }, { kind: 'choice', optionIds: ['o2'] })
      result.current.onAnswerChange({ blockId: 'blk-choice', itemId: 'c1', exerciseVersion: 2 }, { kind: 'choice', optionIds: ['o1'] })
    })

    expect(result.current.answers['blk-choice:c1']?.value).toEqual({ kind: 'choice', optionIds: ['o1'] })

    await waitFor(() => {
      expect(supa.rpc).toHaveBeenCalledTimes(2)
    })

    const firstTs = Date.parse(
      String((supa.rpc.mock.calls[0]?.[1] as Record<string, unknown> | undefined)?.p_client_event_at),
    )
    const secondTs = Date.parse(
      String((supa.rpc.mock.calls[1]?.[1] as Record<string, unknown> | undefined)?.p_client_event_at),
    )
    expect(firstTs).toBeGreaterThan(Date.parse(futureSkewedIso))
    expect(secondTs).toBeGreaterThan(firstTs)
  })

  it('serializes Reset followed immediately by a new selection on another item in the same block', async () => {
    const db = createMockDb()
    const events: string[] = []
    const resetGate: { release: (() => void) | null } = { release: null }
    const supa = createMockSupabase(async (_fn, params) => {
      const isReset = params.p_deleted_at !== null
      events.push(isReset ? `reset-start:${String(params.p_item_id)}` : `save-start:${String(params.p_item_id)}`)
      if (isReset) {
        await new Promise<void>((resolve) => {
          resetGate.release = resolve
        })
      }
      events.push(isReset ? `reset-end:${String(params.p_item_id)}` : `save-end:${String(params.p_item_id)}`)
      return { data: { id: 'ok', status: 'accepted' }, error: null }
    })

    const { result } = renderHook(
      () =>
        useEbookAnswers({
          database: db,
          userId: 'u1',
          ebookId: 'eb1',
          chapterId: 'ch1',
          revisionId: 'rev1',
          document: DOC,
          storedAnswerRows: [
            {
              blockId: 'blk-choice',
              itemId: 'c1',
              exerciseVersion: 2,
              answerJson: JSON.stringify({ kind: 'choice', optionIds: ['o1'] }),
              isChecked: false,
              clientEventAt: '2026-12-15T10:00:00.000Z',
              deletedAt: null,
            },
          ],
          offlineStatus: 'online',
          supabaseClient: supa.client,
        }),
      { wrapper: IntlWrapper },
    )

    act(() => {
      result.current.onResetBlockImmediate({ blockId: 'blk-choice', exerciseVersion: 2 })
      result.current.onAnswerChange({ blockId: 'blk-choice', itemId: 'c2', exerciseVersion: 2 }, { kind: 'choice', optionIds: ['o3'] })
    })

    await waitFor(() => {
      expect(events).toEqual(['reset-start:c1'])
    })

    resetGate.release?.()

    await waitFor(() => {
      expect(events).toEqual(['reset-start:c1', 'reset-end:c1', 'save-start:c2', 'save-end:c2'])
    })

    expect(result.current.answers['blk-choice:c1']).toBeUndefined()
    expect(result.current.answers['blk-choice:c2']?.value).toEqual({ kind: 'choice', optionIds: ['o3'] })

  })

  it('shows an error toast and keeps the selection visible when persistence fails', async () => {
    const failingDb = {
      writeTransaction: async () => {
        throw new Error('disk full')
      },
    } as unknown as LocalDatabase

    const { result } = renderHook(
      () => ({
        answersHook: useEbookAnswers({
          database: failingDb,
          userId: 'u1',
          ebookId: 'eb1',
          chapterId: 'ch1',
          revisionId: 'rev1',
          document: DOC,
          storedAnswerRows: [],
          supabaseClient: null,
        }),
        toasts: useToasts(),
      }),
      { wrapper: IntlWrapper },
    )

    act(() => {
      result.current.answersHook.onAnswerChange(
        { blockId: 'blk-choice', itemId: 'c1', exerciseVersion: 2 },
        { kind: 'choice', optionIds: ['o1'] },
      )
    })

    await waitFor(() => {
      expect(result.current.toasts).toContainEqual(
        expect.objectContaining({
          type: 'error',
          title: MESSAGES.vi['ebooks.answers.saveError'],
        }),
      )
    })

    expect(result.current.answersHook.answers['blk-choice:c1']?.value).toEqual({
      kind: 'choice',
      optionIds: ['o1'],
    })
  })

  it('keeps a pending text answer of the old exercise version, with its own revision, when the new version is typed within the debounce', async () => {
    vi.useFakeTimers()
    const db = createMockDb()
    const { result, rerender } = renderHook(
      ({ revisionId }: { revisionId: string }) =>
        useEbookAnswers({
          database: db,
          userId: 'u1',
          ebookId: 'eb1',
          chapterId: 'ch1',
          revisionId,
          document: DOC,
          storedAnswerRows: [],
          supabaseClient: null,
        }),
      { wrapper: IntlWrapper, initialProps: { revisionId: 'rev1' } },
    )
    act(() => {
      result.current.onAnswerChange({ blockId: 'blk-fill', itemId: 'item-1', exerciseVersion: 1 }, { kind: 'text', value: 'v1' })
    })
    rerender({ revisionId: 'rev2' })
    act(() => {
      result.current.onAnswerChange({ blockId: 'blk-fill', itemId: 'item-1', exerciseVersion: 2 }, { kind: 'text', value: 'v2' })
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(350)
    })
    const rows = await db.getAll<{ exercise_version: number; revision_id: string; answer_json: string }>(
      'SELECT exercise_version, revision_id, answer_json FROM user_ebook_answers ORDER BY exercise_version',
    )
    expect(rows).toEqual([
      { exercise_version: 1, revision_id: 'rev1', answer_json: JSON.stringify({ kind: 'text', value: 'v1' }) },
      { exercise_version: 2, revision_id: 'rev2', answer_json: JSON.stringify({ kind: 'text', value: 'v2' }) },
    ])
  })

  it('falls back to this device only for the checked items the server did not take', async () => {
    const db = createMockDb()
    const supa = createMockSupabase(async (_fn, params) => {
      if (params.p_is_checked === true && params.p_item_id === 'c2') return { data: null, error: new Error('network down') }
      return { data: { id: String(params.p_item_id), status: 'accepted' }, error: null }
    })
    const { result } = renderHook(
      () => ({
        answersHook: useEbookAnswers({
          database: db,
          userId: 'u1',
          ebookId: 'eb1',
          chapterId: 'ch1',
          revisionId: 'rev1',
          document: DOC,
          storedAnswerRows: [],
          offlineStatus: 'online',
          supabaseClient: supa.client,
        }),
        toasts: useToasts(),
      }),
      { wrapper: IntlWrapper },
    )
    act(() => {
      result.current.answersHook.onAnswerChange({ blockId: 'blk-choice', itemId: 'c1', exerciseVersion: 2 }, { kind: 'choice', optionIds: ['o1'] })
      result.current.answersHook.onAnswerChange({ blockId: 'blk-choice', itemId: 'c2', exerciseVersion: 2 }, { kind: 'choice', optionIds: ['o3'] })
    })
    act(() => {
      result.current.answersHook.onCheckBlock({ blockId: 'blk-choice', exerciseVersion: 2 })
    })
    await waitFor(async () => {
      const rows = await db.getAll<{ item_id: string; is_checked: number }>('SELECT item_id, is_checked FROM user_ebook_answers')
      expect(rows).toEqual([{ item_id: 'c2', is_checked: 1 }])
    })
    expect(result.current.toasts).toContainEqual(expect.objectContaining({ title: MESSAGES.vi['ebooks.answers.saveQueued'] }))
  })

  it('reports a server refusal as an error and never queues it on this device', async () => {
    const db = createMockDb()
    const supa = createMockSupabase(async (_fn, params) =>
      params.p_is_checked === true
        ? { data: null, error: { code: '42501', message: 'ebook chapter revision is not accessible' } }
        : { data: { id: 'ok', status: 'accepted' }, error: null },
    )
    const { result } = renderHook(
      () => ({
        answersHook: useEbookAnswers({
          database: db,
          userId: 'u1',
          ebookId: 'eb1',
          chapterId: 'ch1',
          revisionId: 'rev1',
          document: DOC,
          storedAnswerRows: [],
          offlineStatus: 'online',
          supabaseClient: supa.client,
        }),
        toasts: useToasts(),
      }),
      { wrapper: IntlWrapper },
    )
    act(() => {
      result.current.answersHook.onAnswerChange({ blockId: 'blk-choice', itemId: 'c1', exerciseVersion: 2 }, { kind: 'choice', optionIds: ['o1'] })
    })
    act(() => {
      result.current.answersHook.onCheckBlock({ blockId: 'blk-choice', exerciseVersion: 2 })
    })
    await waitFor(() => {
      expect(result.current.answersHook.answers['blk-choice:c1']?.checked).toBe(false)
    })
    expect(result.current.toasts).toContainEqual(expect.objectContaining({ title: MESSAGES.vi['ebooks.answers.saveError'] }))
    expect(result.current.toasts).not.toContainEqual(expect.objectContaining({ title: MESSAGES.vi['ebooks.answers.saveQueued'] }))
    expect(await db.getAll('SELECT id FROM user_ebook_answers')).toEqual([])
  })

  it('does not roll a failed reset back over an answer the learner gave after it', async () => {
    const resetGate: { release: (() => void) | null } = { release: null }
    const supa = createMockSupabase(async (_fn, params) => {
      if (params.p_deleted_at !== null) {
        await new Promise<void>((resolve) => {
          resetGate.release = resolve
        })
        return { data: null, error: new Error('network down') }
      }
      return { data: { id: 'ok', status: 'accepted' }, error: null }
    })
    const { result } = renderHook(
      () =>
        useEbookAnswers({
          database: null,
          userId: 'u1',
          ebookId: 'eb1',
          chapterId: 'ch1',
          revisionId: 'rev1',
          document: DOC,
          storedAnswerRows: [
            {
              blockId: 'blk-choice',
              itemId: 'c1',
              exerciseVersion: 2,
              answerJson: JSON.stringify({ kind: 'choice', optionIds: ['o1'] }),
              isChecked: false,
              clientEventAt: '2026-12-15T10:00:00.000Z',
              deletedAt: null,
            },
          ],
          offlineStatus: 'online',
          supabaseClient: supa.client,
        }),
      { wrapper: IntlWrapper },
    )
    act(() => {
      result.current.onResetBlockImmediate({ blockId: 'blk-choice', exerciseVersion: 2 })
    })
    await waitFor(() => {
      expect(resetGate.release).not.toBeNull()
    })
    act(() => {
      result.current.onAnswerChange({ blockId: 'blk-choice', itemId: 'c1', exerciseVersion: 2 }, { kind: 'choice', optionIds: ['o2'] })
    })
    resetGate.release?.()
    await waitFor(() => {
      expect(supa.rpc).toHaveBeenCalledTimes(2)
    })
    expect(result.current.answers['blk-choice:c1']?.value).toEqual({ kind: 'choice', optionIds: ['o2'] })
  })
  it('keeps the checked items the server took when it refuses a later item of the same check', async () => {
    const db = createMockDb()
    const supa = createMockSupabase(async (_fn, params) =>
      params.p_is_checked === true && params.p_item_id === 'c2'
        ? { data: null, error: { code: '42501', message: 'ebook chapter revision is not accessible' } }
        : { data: { id: String(params.p_item_id), status: 'accepted' }, error: null },
    )
    const { result } = renderHook(
      () =>
        useEbookAnswers({
          database: db,
          userId: 'u1',
          ebookId: 'eb1',
          chapterId: 'ch1',
          revisionId: 'rev1',
          document: DOC,
          storedAnswerRows: [],
          offlineStatus: 'online',
          supabaseClient: supa.client,
        }),
      { wrapper: IntlWrapper },
    )
    act(() => {
      result.current.onAnswerChange({ blockId: 'blk-choice', itemId: 'c1', exerciseVersion: 2 }, { kind: 'choice', optionIds: ['o1'] })
      result.current.onAnswerChange({ blockId: 'blk-choice', itemId: 'c2', exerciseVersion: 2 }, { kind: 'choice', optionIds: ['o3'] })
    })
    act(() => {
      result.current.onCheckBlock({ blockId: 'blk-choice', exerciseVersion: 2 })
    })
    await waitFor(() => {
      expect(result.current.answers['blk-choice:c2']?.checked).toBe(false)
    })
    expect(result.current.answers['blk-choice:c1']?.checked).toBe(true)
    expect(result.current.answers['blk-choice:c2']?.value).toEqual({ kind: 'choice', optionIds: ['o3'] })
    expect(await db.getAll('SELECT id FROM user_ebook_answers')).toEqual([])
  })

  it('unlocks only the items neither the server nor the device saved when the device write fails midway', async () => {
    const db = Object.assign(createMockDb(), { writeTransaction: () => Promise.reject(new Error('disk full')) })
    const supa = createMockSupabase(async (_fn, params) =>
      params.p_is_checked === true && params.p_item_id === 'c2'
        ? { data: null, error: new Error('network down') }
        : { data: { id: String(params.p_item_id), status: 'accepted' }, error: null },
    )
    const { result } = renderHook(
      () =>
        useEbookAnswers({
          database: db,
          userId: 'u1',
          ebookId: 'eb1',
          chapterId: 'ch1',
          revisionId: 'rev1',
          document: DOC,
          storedAnswerRows: [],
          offlineStatus: 'online',
          supabaseClient: supa.client,
        }),
      { wrapper: IntlWrapper },
    )
    act(() => {
      result.current.onAnswerChange({ blockId: 'blk-choice', itemId: 'c1', exerciseVersion: 2 }, { kind: 'choice', optionIds: ['o1'] })
      result.current.onAnswerChange({ blockId: 'blk-choice', itemId: 'c2', exerciseVersion: 2 }, { kind: 'choice', optionIds: ['o3'] })
    })
    act(() => {
      result.current.onCheckBlock({ blockId: 'blk-choice', exerciseVersion: 2 })
    })
    await waitFor(() => {
      expect(result.current.answers['blk-choice:c2']?.checked).toBe(false)
    })
    expect(result.current.answers['blk-choice:c1']?.checked).toBe(true)
  })

  it('sends one event id per check and stores the same id with the rows kept on this device', async () => {
    const db = createMockDb()
    const supa = createMockSupabase(async (_fn, params) =>
      params.p_is_checked === true && params.p_item_id === 'c2'
        ? { data: null, error: new Error('network down') }
        : { data: { id: String(params.p_item_id), status: 'accepted' }, error: null },
    )
    const { result } = renderHook(
      () =>
        useEbookAnswers({
          database: db,
          userId: 'u1',
          ebookId: 'eb1',
          chapterId: 'ch1',
          revisionId: 'rev1',
          document: DOC,
          storedAnswerRows: [],
          offlineStatus: 'online',
          supabaseClient: supa.client,
        }),
      { wrapper: IntlWrapper },
    )
    act(() => {
      result.current.onAnswerChange({ blockId: 'blk-choice', itemId: 'c1', exerciseVersion: 2 }, { kind: 'choice', optionIds: ['o1'] })
      result.current.onAnswerChange({ blockId: 'blk-choice', itemId: 'c2', exerciseVersion: 2 }, { kind: 'choice', optionIds: ['o3'] })
    })
    act(() => {
      result.current.onCheckBlock({ blockId: 'blk-choice', exerciseVersion: 2 })
    })
    await waitFor(async () => {
      expect(await db.getAll('SELECT item_id FROM user_ebook_answers')).toEqual([{ item_id: 'c2' }])
    })
    const checkCalls = supa.rpc.mock.calls.filter(([, params]) => params.p_is_checked === true)
    const answerCalls = supa.rpc.mock.calls.filter(([, params]) => params.p_is_checked === false)
    const checkEventIds = new Set(checkCalls.map(([, params]) => params.p_client_event_id))
    expect(checkEventIds.size).toBe(1)
    expect(answerCalls.map(([, params]) => params.p_client_event_id)).not.toContain([...checkEventIds][0])
    const stored = await db.getAll<{ client_event_id: string }>('SELECT client_event_id FROM user_ebook_answers')
    expect(stored).toEqual([{ client_event_id: [...checkEventIds][0] }])
  })
})
