import { UpdateType, type CrudEntry } from '@powersync/web'

import { READ_ONLY_TABLES } from './schema'

export type UploadAction =
  | { kind: 'saveStudySession'; sessionId: string }
  | { kind: 'clientLog'; row: Record<string, unknown> }
  | { kind: 'notificationMark'; mark: { op: unknown; id: unknown; at: unknown; seen: unknown } }
  | { kind: 'supportMark'; mark: { op: unknown; through: unknown } }
  | { kind: 'reminderReceipt'; receipt: ReminderReceiptArguments }
  | { kind: 'saveExamAttempt'; attemptId: string }
  | { kind: 'discardExamAttempt'; attemptId: string }
  | { kind: 'saveExamMark'; markId: string }
  | { kind: 'saveMistakeVault'; entryId: string }
  | { kind: 'deleteMistakeVault'; entryId: string }
  | { kind: 'saveExamTarget'; targetId: string }
  | { kind: 'deleteExamTarget'; targetId: string }
  | { kind: 'saveReadingPosition'; progressId: string }
  | { kind: 'saveChapterPosition'; progressId: string }
  | { kind: 'resetChapterProgress'; reset: { p_chapter_id: unknown; p_reset_at: unknown } }
  | { kind: 'saveEbookLibrary'; libraryId: string }
  | { kind: 'saveEbookBookProgress'; progressId: string }
  | { kind: 'saveEbookChapterProgress'; progressId: string }
  | { kind: 'saveEbookAnswer'; answerId: string }
  | { kind: 'upsert'; table: string; row: Record<string, unknown> }
  | { kind: 'update'; table: string; id: string; patch: Record<string, unknown> }
  | { kind: 'delete'; table: string; id: string }
  | { kind: 'skip'; reason: string }

export interface ReminderReceiptArguments {
  p_kind: unknown
  p_at: unknown
  p_owner_id: unknown
  p_trigger_due_at: unknown
  p_slot_at: unknown
  p_notification_id: unknown
  p_total: unknown
  p_decks: unknown
}

function parsedJsonOrNull(value: unknown): unknown {
  if (typeof value !== 'string') return null
  try {
    return JSON.parse(value) as unknown
  } catch {
    return null
  }
}

function reminderReceiptArguments(data: Record<string, unknown>): ReminderReceiptArguments {
  return {
    p_kind: data.kind ?? null,
    p_at: data.at ?? null,
    p_owner_id: data.owner_id ?? null,
    p_trigger_due_at: data.trigger_due_at ?? null,
    p_slot_at: data.slot_at ?? null,
    p_notification_id: data.notification_id ?? null,
    p_total: data.total ?? null,
    p_decks: parsedJsonOrNull(data.decks),
  }
}

const JSONB_COLUMNS: Readonly<Record<string, readonly string[]>> = {
  user_preferences: ['value'],
  client_logs: ['context'],
}

function decodeJsonbColumns(table: string, data: Record<string, unknown> | undefined): Record<string, unknown> {
  const decoded: Record<string, unknown> = { ...data }
  for (const columnName of JSONB_COLUMNS[table] ?? []) {
    const value = decoded[columnName]
    if (typeof value === 'string') {
      try {
        decoded[columnName] = JSON.parse(value) as unknown
      } catch {
      }
    }
  }
  return decoded
}

export function planUpload(entry: CrudEntry): UploadAction {
  if (READ_ONLY_TABLES.has(entry.table)) {
    return { kind: 'skip', reason: `${entry.table} is a read-only catalogue` }
  }

  if (entry.table === 'client_logs') {
    return entry.op === UpdateType.PUT
      ? { kind: 'clientLog', row: { ...decodeJsonbColumns(entry.table, entry.opData), id: entry.id } }
      : { kind: 'skip', reason: 'client_logs is insert-only' }
  }

  if (entry.table === 'notification_marks') {
    if (entry.op !== UpdateType.PUT) return { kind: 'skip', reason: 'notification_marks is insert-only' }
    const { op, notification_id: id, at, seen } = entry.opData ?? {}
    return { kind: 'notificationMark', mark: { op, id, at, seen } }
  }

  if (entry.table === 'srs_reminder_receipts_queue') {
    if (entry.op !== UpdateType.PUT) return { kind: 'skip', reason: 'srs_reminder_receipts_queue is insert-only' }
    return { kind: 'reminderReceipt', receipt: reminderReceiptArguments(entry.opData ?? {}) }
  }

  if (entry.table === 'support_marks') {
    if (entry.op !== UpdateType.PUT) return { kind: 'skip', reason: 'support_marks is insert-only' }
    const { op, through } = entry.opData ?? {}
    return { kind: 'supportMark', mark: { op, through } }
  }

  const examAction = planExamUpload(entry)
  if (examAction !== null) return examAction

  if (entry.table === 'user_story_progress') {
    return entry.op === UpdateType.DELETE ? { kind: 'skip', reason: 'a reading position is never deleted' } : { kind: 'saveReadingPosition', progressId: entry.id }
  }

  if (entry.table === 'user_chapter_progress') {
    return entry.op === UpdateType.DELETE ? { kind: 'skip', reason: 'a place in a chapter is never deleted' } : { kind: 'saveChapterPosition', progressId: entry.id }
  }

  if (entry.table === 'story_chapter_resets') {
    if (entry.op !== UpdateType.PUT) return { kind: 'skip', reason: 'story_chapter_resets is insert-only' }
    const { chapter_id, reset_at } = entry.opData ?? {}
    return { kind: 'resetChapterProgress', reset: { p_chapter_id: chapter_id, p_reset_at: reset_at } }
  }

  const ebookAction = planEbookUpload(entry)
  if (ebookAction !== null) return ebookAction

  if (entry.table === 'study_sessions' && entry.op !== UpdateType.DELETE) {
    return { kind: 'saveStudySession', sessionId: entry.id }
  }

  switch (entry.op) {
    case UpdateType.PUT:
      return { kind: 'upsert', table: entry.table, row: { ...decodeJsonbColumns(entry.table, entry.opData), id: entry.id } }
    case UpdateType.PATCH:
      return { kind: 'update', table: entry.table, id: entry.id, patch: decodeJsonbColumns(entry.table, entry.opData) }
    case UpdateType.DELETE:
      return { kind: 'delete', table: entry.table, id: entry.id }
  }
}

const EXAM_ATTEMPT_TABLES: ReadonlySet<string> = new Set(['exam_attempts', 'exam_attempt_answers', 'exam_results'])

function planExamUpload(entry: CrudEntry): UploadAction | null {
  if (entry.table === 'exam_question_marks') return { kind: 'saveExamMark', markId: entry.id }
  if (entry.table === 'exam_mistake_vault') {
    return entry.op === UpdateType.DELETE ? { kind: 'deleteMistakeVault', entryId: entry.id } : { kind: 'saveMistakeVault', entryId: entry.id }
  }
  if (entry.table === 'exam_targets') {
    return entry.op === UpdateType.DELETE ? { kind: 'deleteExamTarget', targetId: entry.id } : { kind: 'saveExamTarget', targetId: entry.id }
  }
  if (!EXAM_ATTEMPT_TABLES.has(entry.table)) return null
  const attemptId = entry.id.split(':')[0] ?? entry.id
  if (entry.op !== UpdateType.DELETE) return { kind: 'saveExamAttempt', attemptId }
  return entry.table === 'exam_attempts' ? { kind: 'discardExamAttempt', attemptId } : { kind: 'skip', reason: `${entry.table} goes with its attempt` }
}

function planEbookUpload(entry: CrudEntry): UploadAction | null {
  if (entry.table === 'user_ebook_library') {
    return entry.op === UpdateType.DELETE
      ? { kind: 'skip', reason: 'ebook library uses deleted_at tombstones, never hard delete' }
      : { kind: 'saveEbookLibrary', libraryId: entry.id }
  }
  if (entry.table === 'user_ebook_book_progress') {
    return entry.op === UpdateType.DELETE
      ? { kind: 'skip', reason: 'ebook book progress is never deleted' }
      : { kind: 'saveEbookBookProgress', progressId: entry.id }
  }
  if (entry.table === 'user_ebook_chapter_progress') {
    return entry.op === UpdateType.DELETE
      ? { kind: 'skip', reason: 'ebook chapter progress is never deleted' }
      : { kind: 'saveEbookChapterProgress', progressId: entry.id }
  }
  if (entry.table === 'user_ebook_answers') {
    return entry.op === UpdateType.DELETE
      ? { kind: 'skip', reason: 'ebook answers use deleted_at tombstones, never hard delete' }
      : { kind: 'saveEbookAnswer', answerId: entry.id }
  }
  return null
}

export function isPermanentUploadError(code: string | undefined): boolean {
  if (code === undefined) return false
  return code.startsWith('22') || code.startsWith('23') || code === '42501'
}

export function isRetryableLogError(code: string | undefined): boolean {
  return code === undefined || code === '' || code.startsWith('PGRST30') || code === '42501'
}
