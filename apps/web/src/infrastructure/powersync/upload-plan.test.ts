import { UpdateType, type CrudEntry } from '@powersync/web'
import { describe, expect, it } from 'vitest'

import { isPermanentUploadError, isRetryableLogError, planUpload } from './upload-plan'

function entry(table: string, op: UpdateType, opData?: Record<string, unknown>): CrudEntry {
  return { clientId: 1, id: 'row-1', op, table, opData } as CrudEntry
}

describe('planUpload', () => {
  it('routes study session inserts and updates through the RPC', () => {
    expect(planUpload(entry('study_sessions', UpdateType.PUT, { state: '{}' }))).toEqual({ kind: 'saveStudySession', sessionId: 'row-1' })
    expect(planUpload(entry('study_sessions', UpdateType.PATCH, { revision: 3 }))).toEqual({ kind: 'saveStudySession', sessionId: 'row-1' })
  })

  it('deletes study sessions directly (allowed by RLS)', () => {
    expect(planUpload(entry('study_sessions', UpdateType.DELETE))).toEqual({ kind: 'delete', table: 'study_sessions', id: 'row-1' })
  })

  it('maps owner tables to upsert / update / delete', () => {
    expect(planUpload(entry('decks', UpdateType.PUT, { first_name: 'IELTS' }))).toEqual({
      kind: 'upsert',
      table: 'decks',
      row: { id: 'row-1', first_name: 'IELTS' },
    })
    expect(planUpload(entry('cards', UpdateType.PATCH, { deck_id: 'd2' }))).toEqual({
      kind: 'update',
      table: 'cards',
      id: 'row-1',
      patch: { deck_id: 'd2' },
    })
    expect(planUpload(entry('card_progress', UpdateType.DELETE))).toEqual({ kind: 'delete', table: 'card_progress', id: 'row-1' })
  })

  it('sends a deck change that only sets its picture as an update of that one column, null included (ADR 0009)', () => {
    expect(planUpload(entry('decks', UpdateType.PATCH, { illustration_key: 12 }))).toEqual({ kind: 'update', table: 'decks', id: 'row-1', patch: { illustration_key: 12 } })
    expect(planUpload(entry('decks', UpdateType.PATCH, { illustration_key: null }))).toEqual({ kind: 'update', table: 'decks', id: 'row-1', patch: { illustration_key: null } })
  })

  it('collects device logs for the batch RPC, with the context as JSON, and ignores anything but inserts', () => {
    expect(planUpload(entry('client_logs', UpdateType.PUT, { level: 'error', context: '{"online":true}' }))).toEqual({
      kind: 'clientLog',
      row: { id: 'row-1', level: 'error', context: { online: true } },
    })
    expect(planUpload(entry('client_logs', UpdateType.DELETE))).toMatchObject({ kind: 'skip' })
  })

  it('collects inbox marks for the batch RPC as {op, id, at}, and ignores anything but inserts', () => {
    expect(planUpload(entry('notification_marks', UpdateType.PUT, { op: 'read', notification_id: 'n-1', at: '2026-11-23T08:00:00.000Z' }))).toEqual({
      kind: 'notificationMark',
      mark: { op: 'read', id: 'n-1', at: '2026-11-23T08:00:00.000Z' },
    })
    expect(planUpload(entry('notification_marks', UpdateType.PUT, { op: 'opened', at: '2026-11-23T08:00:00.000Z' }))).toEqual({
      kind: 'notificationMark',
      mark: { op: 'opened', id: undefined, at: '2026-11-23T08:00:00.000Z' },
    })
    expect(planUpload(entry('notification_marks', UpdateType.DELETE))).toMatchObject({ kind: 'skip' })
  })

  it('passes the server version the device showed as seen with each inbox mark', () => {
    expect(planUpload(entry('notification_marks', UpdateType.PUT, { op: 'read', notification_id: 'n-1', at: '2026-11-23T08:00:00.000Z', seen: '2026-11-22T08:00:00.000Z' }))).toEqual({
      kind: 'notificationMark',
      mark: { op: 'read', id: 'n-1', at: '2026-11-23T08:00:00.000Z', seen: '2026-11-22T08:00:00.000Z' },
    })
  })

  it('collects review reminder receipts as RPC arguments, the deck lines decoded, and ignores anything but inserts', () => {
    expect(
      planUpload(
        entry('srs_reminder_receipts_queue', UpdateType.PUT, {
          owner_id: 'u-1',
          kind: 'delivered',
          at: '2026-12-18T08:00:00.000Z',
          trigger_due_at: 1766044800123,
          slot_at: 1766044860000,
          total: 3,
          decks: '[{"id":"d1","name":"Korean","count":3}]',
        }),
      ),
    ).toEqual({
      kind: 'reminderReceipt',
      receipt: {
        p_kind: 'delivered',
        p_at: '2026-12-18T08:00:00.000Z',
        p_owner_id: 'u-1',
        p_trigger_due_at: 1766044800123,
        p_slot_at: 1766044860000,
        p_notification_id: null,
        p_total: 3,
        p_decks: [{ id: 'd1', name: 'Korean', count: 3 }],
      },
    })
    expect(planUpload(entry('srs_reminder_receipts_queue', UpdateType.PUT, { kind: 'opened', at: '2026-12-18T08:00:00.000Z', notification_id: 'n-1', decks: '{broken' }))).toEqual({
      kind: 'reminderReceipt',
      receipt: { p_kind: 'opened', p_at: '2026-12-18T08:00:00.000Z', p_owner_id: null, p_trigger_due_at: null, p_slot_at: null, p_notification_id: 'n-1', p_total: null, p_decks: null },
    })
    expect(planUpload(entry('srs_reminder_receipts_queue', UpdateType.DELETE))).toMatchObject({ kind: 'skip' })
  })

  it('collects support chat read marks as {op, through}, and ignores anything but inserts', () => {
    expect(planUpload(entry('support_marks', UpdateType.PUT, { op: 'read', through: '2026-11-25T08:00:00.000Z' }))).toEqual({
      kind: 'supportMark',
      mark: { op: 'read', through: '2026-11-25T08:00:00.000Z' },
    })
    expect(planUpload(entry('support_marks', UpdateType.DELETE))).toMatchObject({ kind: 'skip' })
  })

  it('never uploads the support chat tables themselves (server-written; the person sends by RPC while online)', () => {
    expect(planUpload(entry('support_messages', UpdateType.PUT, { body: 'x' }))).toMatchObject({ kind: 'skip' })
    expect(planUpload(entry('support_conversations', UpdateType.PATCH, { status: 'closed' }))).toMatchObject({ kind: 'skip' })
  })

  it('never uploads the inbox tables themselves (server-written)', () => {
    expect(planUpload(entry('notifications', UpdateType.PATCH, { read_at: 'x' }))).toMatchObject({ kind: 'skip' })
    expect(planUpload(entry('notification_state', UpdateType.PUT, { last_opened_at: 'x' }))).toMatchObject({ kind: 'skip' })
  })

  it('leaves an unreadable context as text instead of throwing (a throw would block the whole queue)', () => {
    expect(planUpload(entry('client_logs', UpdateType.PUT, { context: '{oops' }))).toEqual({
      kind: 'clientLog',
      row: { id: 'row-1', context: '{oops' },
    })
  })

  it('sends jsonb columns as JSON values, not as JSON strings', () => {
    expect(planUpload(entry('user_preferences', UpdateType.PUT, { key: 'appearance.theme', value: '"dark"' }))).toEqual({
      kind: 'upsert',
      table: 'user_preferences',
      row: { id: 'row-1', key: 'appearance.theme', value: 'dark' },
    })
    expect(planUpload(entry('user_preferences', UpdateType.PATCH, { value: '{"size":2}' }))).toMatchObject({
      patch: { value: { size: 2 } },
    })
  })

  it('uploads the reading position through the merging RPC, never as a row of its own, and never the story catalogue', () => {
    expect(planUpload(entry('user_story_progress', UpdateType.PUT, { story_id: 's1', read_chapter_ids: '["c1","c2"]' }))).toEqual({
      kind: 'saveReadingPosition',
      progressId: 'row-1',
    })
    expect(planUpload(entry('user_story_progress', UpdateType.PATCH, { char_offset: 40 }))).toEqual({ kind: 'saveReadingPosition', progressId: 'row-1' })
    expect(planUpload(entry('user_story_progress', UpdateType.DELETE))).toMatchObject({ kind: 'skip' })
    expect(planUpload(entry('user_chapter_progress', UpdateType.PUT, { chapter_id: 'c1', char_offset: 40 }))).toEqual({ kind: 'saveChapterPosition', progressId: 'row-1' })
    expect(planUpload(entry('user_chapter_progress', UpdateType.PATCH, { char_offset: 80 }))).toEqual({ kind: 'saveChapterPosition', progressId: 'row-1' })
    expect(planUpload(entry('user_chapter_progress', UpdateType.DELETE))).toMatchObject({ kind: 'skip' })
    expect(planUpload(entry('story_chapter_resets', UpdateType.PUT, { chapter_id: 'c1', reset_at: '2026-12-23T10:00:00.000Z' }))).toEqual({
      kind: 'resetChapterProgress',
      reset: { p_chapter_id: 'c1', p_reset_at: '2026-12-23T10:00:00.000Z' },
    })
    expect(planUpload(entry('story_chapter_resets', UpdateType.DELETE))).toMatchObject({ kind: 'skip' })
    expect(planUpload(entry('story_chapter_likes', UpdateType.PUT, { chapter_id: 'c1', deleted_at: null }))).toEqual({
      kind: 'upsert',
      table: 'story_chapter_likes',
      row: { id: 'row-1', chapter_id: 'c1', deleted_at: null },
    })
    for (const table of ['stories', 'story_tags', 'story_chapters', 'story_paragraphs', 'story_paragraph_translations', 'story_glossary_terms', 'story_stats']) {
      expect(planUpload(entry(table, UpdateType.PUT, { title: 'x' }))).toMatchObject({ kind: 'skip' })
    }
  })

  it('sends a whole exam attempt through its RPC, whichever of its rows changed', () => {
    const answer = { clientId: 1, id: 'a1:q1', op: UpdateType.PATCH, table: 'exam_attempt_answers' } as CrudEntry
    expect(planUpload(answer)).toEqual({ kind: 'saveExamAttempt', attemptId: 'a1' })
    expect(planUpload({ ...entry('exam_results', UpdateType.PUT), id: 'a1' } as CrudEntry)).toEqual({ kind: 'saveExamAttempt', attemptId: 'a1' })
    expect(planUpload({ ...entry('exam_attempts', UpdateType.DELETE), id: 'a1' } as CrudEntry)).toEqual({ kind: 'discardExamAttempt', attemptId: 'a1' })
    expect(planUpload({ ...answer, op: UpdateType.DELETE } as CrudEntry).kind).toBe('skip')
    expect(planUpload(entry('exam_question_marks', UpdateType.DELETE))).toEqual({ kind: 'saveExamMark', markId: 'row-1' })
    expect(planUpload(entry('exam_versions', UpdateType.PUT)).kind).toBe('skip')
  })

  it('routes Mistake Vault and exam target edits through their RPCs, deletes included', () => {
    expect(planUpload(entry('exam_mistake_vault', UpdateType.PUT, { box: 1 }))).toEqual({ kind: 'saveMistakeVault', entryId: 'row-1' })
    expect(planUpload(entry('exam_mistake_vault', UpdateType.PATCH, { box: 2 }))).toEqual({ kind: 'saveMistakeVault', entryId: 'row-1' })
    expect(planUpload(entry('exam_mistake_vault', UpdateType.DELETE))).toEqual({ kind: 'deleteMistakeVault', entryId: 'row-1' })
    expect(planUpload(entry('exam_targets', UpdateType.PUT, { target_level: 2 }))).toEqual({ kind: 'saveExamTarget', targetId: 'row-1' })
    expect(planUpload(entry('exam_targets', UpdateType.PATCH, { daily_minutes: 20 }))).toEqual({ kind: 'saveExamTarget', targetId: 'row-1' })
    expect(planUpload(entry('exam_targets', UpdateType.DELETE))).toEqual({ kind: 'deleteExamTarget', targetId: 'row-1' })
  })

  it('routes learner ebook mutations through merging RPCs, blocks hard deletes, and skips all read-only ebook tables', () => {
    expect(planUpload(entry('user_ebook_library', UpdateType.PUT, { ebook_id: 'b1' }))).toEqual({ kind: 'saveEbookLibrary', libraryId: 'row-1' })
    expect(planUpload(entry('user_ebook_library', UpdateType.PATCH, { deleted_at: '2026-12-16T08:00:00.000Z' }))).toEqual({ kind: 'saveEbookLibrary', libraryId: 'row-1' })
    expect(planUpload(entry('user_ebook_library', UpdateType.DELETE))).toMatchObject({ kind: 'skip' })

    expect(planUpload(entry('user_ebook_book_progress', UpdateType.PUT, { ebook_id: 'b1' }))).toEqual({ kind: 'saveEbookBookProgress', progressId: 'row-1' })
    expect(planUpload(entry('user_ebook_book_progress', UpdateType.PATCH, { page_id: 'p2' }))).toEqual({ kind: 'saveEbookBookProgress', progressId: 'row-1' })
    expect(planUpload(entry('user_ebook_book_progress', UpdateType.DELETE))).toMatchObject({ kind: 'skip' })

    expect(planUpload(entry('user_ebook_chapter_progress', UpdateType.PUT, { chapter_id: 'c1' }))).toEqual({ kind: 'saveEbookChapterProgress', progressId: 'row-1' })
    expect(planUpload(entry('user_ebook_chapter_progress', UpdateType.PATCH, { completion_pct: 60 }))).toEqual({ kind: 'saveEbookChapterProgress', progressId: 'row-1' })
    expect(planUpload(entry('user_ebook_chapter_progress', UpdateType.DELETE))).toMatchObject({ kind: 'skip' })

    expect(planUpload(entry('user_ebook_answers', UpdateType.PUT, { answer_json: '{"choice":"A"}' }))).toEqual({ kind: 'saveEbookAnswer', answerId: 'row-1' })
    expect(planUpload(entry('user_ebook_answers', UpdateType.PATCH, { deleted_at: '2026-12-16T08:05:00.000Z' }))).toEqual({ kind: 'saveEbookAnswer', answerId: 'row-1' })
    expect(planUpload(entry('user_ebook_answers', UpdateType.DELETE))).toMatchObject({ kind: 'skip' })

    const readOnlyEbookTables = [
      'ebook_series',
      'ebooks',
      'ebook_translation_languages',
      'ebook_deck_links',
      'ebook_chapters',
      'ebook_chapter_revisions',
      'ebook_chapter_translation_revisions',
      'ebook_sheet_profiles',
      'ebook_audio_tracks',
    ]
    for (const table of readOnlyEbookTables) {
      expect(planUpload(entry(table, UpdateType.PUT, { title: 'x' }))).toMatchObject({ kind: 'skip' })
      expect(planUpload(entry(table, UpdateType.PATCH, { title: 'y' }))).toMatchObject({ kind: 'skip' })
      expect(planUpload(entry(table, UpdateType.DELETE))).toMatchObject({ kind: 'skip' })
    }
  })

  it('never uploads reference catalogues', () => {
    expect(planUpload(entry('languages', UpdateType.PUT, { code: 'xx' })).kind).toBe('skip')
    expect(planUpload(entry('study_games', UpdateType.DELETE)).kind).toBe('skip')
  })
})

describe('isPermanentUploadError', () => {
  it.each(['22023', '23505', '23503', '42501'])('drops %s (will never succeed on retry)', (code) => {
    expect(isPermanentUploadError(code)).toBe(true)
  })

  it.each([undefined, '08006', '57014', 'PGRST301'])('retries %s', (code) => {
    expect(isPermanentUploadError(code)).toBe(false)
  })
})

describe('isRetryableLogError', () => {
  it('retries when there was no answer or the token was the problem, and drops every other answer', () => {
    expect(isRetryableLogError(undefined)).toBe(true)
    expect(isRetryableLogError('')).toBe(true)
    expect(isRetryableLogError('PGRST301')).toBe(true)
    expect(isRetryableLogError('42501')).toBe(true)
    expect(isRetryableLogError('23514')).toBe(false)
    expect(isRetryableLogError('22P02')).toBe(false)
    expect(isRetryableLogError('54000')).toBe(false)
    expect(isRetryableLogError('PGRST202')).toBe(false)
  })
})
