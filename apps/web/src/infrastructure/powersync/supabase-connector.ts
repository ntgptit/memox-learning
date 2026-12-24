import type { AbstractPowerSyncDatabase, CrudEntry, PowerSyncBackendConnector, PowerSyncCredentials } from '@powersync/web'
import type { SupabaseClient } from '@supabase/supabase-js'

import { isSnapshotWriteOutcome } from '@/shared/lib/snapshot-write-outcome'
import { createLogger } from '@/shared/logging/logger'

import selectExamAttemptAnswersToUploadSql from './sql/select-exam-attempt-answers-to-upload.sql?raw'
import selectExamAttemptToUploadSql from './sql/select-exam-attempt-to-upload.sql?raw'
import selectExamMarkToUploadSql from './sql/select-exam-mark-to-upload.sql?raw'
import selectExamResultToUploadSql from './sql/select-exam-result-to-upload.sql?raw'
import selectChapterPositionToUploadSql from './sql/select-chapter-position-to-upload.sql?raw'
import selectReadingPositionToUploadSql from './sql/select-reading-position-to-upload.sql?raw'
import selectStudySessionToUploadSql from './sql/select-study-session-to-upload.sql?raw'
import { decodeAttemptSettings } from './attempt-settings'
import { decodeAudioPositions } from './audio-positions'
import { applyEbookUpload } from './ebook-upload'
import { applyExamMasteryUpload } from './exam-mastery-upload'
import { asThrownUploadFailure } from './upload-failure'
import { defineStatement } from './sql-statement'
import { emptySideChannelRows, submitSideChannelRows } from './side-channel-upload'
import { isPermanentUploadError, planUpload, type UploadAction } from './upload-plan'
import { recordUploadOutcome, type UploadOutcome } from './upload-tally'

const selectStudySessionToUpload = defineStatement(selectStudySessionToUploadSql)
const selectExamAttemptToUpload = defineStatement(selectExamAttemptToUploadSql)
const selectExamAttemptAnswersToUpload = defineStatement(selectExamAttemptAnswersToUploadSql)
const selectExamResultToUpload = defineStatement(selectExamResultToUploadSql)
const selectExamMarkToUpload = defineStatement(selectExamMarkToUploadSql)
const selectReadingPositionToUpload = defineStatement(selectReadingPositionToUploadSql)
const selectChapterPositionToUpload = defineStatement(selectChapterPositionToUploadSql)
const log = createLogger('sync-upload')

interface LocalStudySessionRow {
  id: string
  study_mode: string
  status: string
  state_schema_version: number
  state: string
  revision: number
  started_at: string | null
}

interface LocalReadingPositionRow {
  story_id: string
  chapter_id: string | null
  paragraph_id: string | null
  char_offset: number | null
  paragraph_position: number | null
  ratio: number | null
  read_chapter_ids: string | null
  read_at: string | null
}

interface LocalChapterPositionRow {
  chapter_id: string
  paragraph_id: string | null
  char_offset: number | null
  paragraph_position: number | null
  ratio: number | null
  read_at: string | null
}

const READING_POSITION_OUTCOMES: ReadonlySet<unknown> = new Set(['saved', 'stale'])

function chapterIdsOf(text: string | null): unknown[] {
  try {
    const parsed = text === null ? [] : (JSON.parse(text) as unknown)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

interface LocalExamAnswerRow {
  question_ref: string
  answer: string | null
  time_ms: number
  checked_at: string | null
  is_correct: number | null
  saved_at: string
}

interface LocalExamResultRow {
  section_scores: string | null
  detail: string | null
  [column: string]: unknown
}

interface LocalExamMarkRow {
  version_id: string
  question_ref: string
  bookmarked: number
  note: string | null
}

const EXAM_SAVE_OUTCOMES: ReadonlySet<unknown> = new Set(['saved', 'closed', 'deferred'])

const UNKNOWN_ATTEMPT = '22023'

const parseJsonText = (text: string | null): unknown => (text === null ? null : (JSON.parse(text) as unknown))

interface PostgrestLikeError {
  code?: string
  message: string
}

type ServerAnswer = Readonly<{ rejected: false } | { rejected: true; code: string | undefined }>

const ACCEPTED: ServerAnswer = { rejected: false }

export class SupabaseConnector implements PowerSyncBackendConnector {
  private readonly supabase: SupabaseClient
  private readonly powerSyncUrl: string

  constructor(supabase: SupabaseClient, powerSyncUrl: string) {
    this.supabase = supabase
    this.powerSyncUrl = powerSyncUrl
  }

  async fetchCredentials(): Promise<PowerSyncCredentials | null> {
    const { data, error } = await this.supabase.auth.getSession()
    if (error) throw error
    const session = data.session
    if (session === null) return null
    return {
      endpoint: this.powerSyncUrl,
      token: session.access_token,
      expiresAt: session.expires_at === undefined ? undefined : new Date(session.expires_at * 1000),
    }
  }

  async uploadData(database: AbstractPowerSyncDatabase): Promise<void> {
    try {
      await this.uploadNextTransaction(database)
    } catch (error) {
      throw asThrownUploadFailure(error)
    }
  }

  private async uploadNextTransaction(database: AbstractPowerSyncDatabase): Promise<void> {
    const transaction = await database.getNextCrudTransaction()
    if (transaction === null) return

    const sideChannel = emptySideChannelRows()
    const attemptAnswers = new Map<string, ServerAnswer>()
    const outcome: { uploaded: string[]; rejected: { table: string; code: string | undefined }[] } = { uploaded: [], rejected: [] }
    for (const entry of transaction.crud) {
      const action = planUpload(entry)
      if (action.kind === 'clientLog') {
        sideChannel.logRows.push(action.row)
        continue
      }
      if (action.kind === 'notificationMark') {
        sideChannel.noteMarks.push(action.mark)
        continue
      }
      if (action.kind === 'supportMark') {
        sideChannel.supportMarks.push(action.mark)
        continue
      }
      if (action.kind === 'reminderReceipt') {
        sideChannel.reminderReceipts.push(action.receipt)
        continue
      }
      if (action.kind === 'skip') continue
      const attemptId = action.kind === 'saveExamAttempt' ? action.attemptId : null
      const answer = (attemptId === null ? undefined : attemptAnswers.get(attemptId)) ?? (await this.applyOrReject(database, action, entry))
      if (attemptId !== null) attemptAnswers.set(attemptId, answer)
      if (answer.rejected) outcome.rejected.push({ table: entry.table, code: answer.code })
      else outcome.uploaded.push(entry.table)
    }

    await submitSideChannelRows(this.supabase, sideChannel)
    await transaction.complete()
    recordUploadOutcome(database, outcome satisfies UploadOutcome)
  }

  private async applyOrReject(database: AbstractPowerSyncDatabase, action: UploadAction, entry: CrudEntry): Promise<ServerAnswer> {
    try {
      await this.apply(database, action)
      return ACCEPTED
    } catch (error) {
      const code = (error as PostgrestLikeError).code
      if (!isPermanentUploadError(code)) throw error
      log.error(`upload rejected permanently table=${entry.table} op=${entry.op} id=${entry.id}`, error)
      return { rejected: true, code }
    }
  }

  private async apply(database: AbstractPowerSyncDatabase, action: UploadAction): Promise<void> {
    switch (action.kind) {
      case 'skip':
        return
      case 'clientLog':
      case 'notificationMark':
      case 'supportMark':
      case 'reminderReceipt':
        return
      case 'saveStudySession':
        return this.saveStudySession(database, action.sessionId)
      case 'saveExamAttempt':
        return this.saveExamAttempt(database, action.attemptId)
      case 'discardExamAttempt':
        return this.discardExamAttempt(action.attemptId)
      case 'saveExamMark':
        return this.saveExamMark(database, action.markId)
      case 'saveReadingPosition':
        return this.saveReadingPosition(database, action.progressId)
      case 'saveChapterPosition':
        return this.saveChapterPosition(database, action.progressId)
      case 'resetChapterProgress':
        return throwIfError(await this.supabase.rpc('fc_stories_reset_chapter_progress', action.reset))
      case 'saveEbookLibrary':
      case 'saveEbookBookProgress':
      case 'saveEbookChapterProgress':
      case 'saveEbookAnswer':
        return applyEbookUpload(this.supabase, database, action)
      case 'saveMistakeVault':
      case 'deleteMistakeVault':
      case 'saveExamTarget':
      case 'deleteExamTarget':
        return applyExamMasteryUpload(this.supabase, database, action)
      case 'upsert':
        return throwIfError(await this.supabase.from(action.table).upsert(action.row))
      case 'update':
        return throwIfError(await this.supabase.from(action.table).update(action.patch).eq('id', action.id))
      case 'delete':
        return throwIfError(await this.supabase.from(action.table).delete().eq('id', action.id))
    }
  }

  private async saveStudySession(database: AbstractPowerSyncDatabase, sessionId: string): Promise<void> {
    const row = await database.getOptional<LocalStudySessionRow>(selectStudySessionToUpload.sql, [sessionId])
    if (row === null) return

    const { data, error } = await this.supabase.rpc('fc_study_save_study_session', {
      p_id: row.id,
      p_study_mode: row.study_mode,
      p_status: row.status,
      p_state_schema_version: row.state_schema_version,
      p_state: JSON.parse(row.state) as unknown,
      p_revision: row.revision,
      p_started_at: row.started_at,
    })
    throwIfError({ error })
    if (!isSnapshotWriteOutcome(data)) {
      throw new Error(`Unexpected fc_study_save_study_session result: ${String(data)}`)
    }
  }

  private async saveExamAttempt(database: AbstractPowerSyncDatabase, attemptId: string): Promise<void> {
    const attempt = await database.getOptional<Record<string, unknown>>(selectExamAttemptToUpload.sql, [attemptId])
    if (attempt === null) return
    const answers = await database.getAll<LocalExamAnswerRow>(selectExamAttemptAnswersToUpload.sql, [attemptId])
    const result = await database.getOptional<LocalExamResultRow>(selectExamResultToUpload.sql, [attemptId])
    const { audio_positions: rawAudioPositions, settings: rawSettings, ...attemptFields } = attempt
    const decodedAudioPositions = decodeAudioPositions(rawAudioPositions, (reason) => {
      log.warn(`ignoring ${reason} audio_positions on attempt id=${attemptId}`)
    })
    const { data, error } = await this.supabase.rpc('fc_exams_save_attempt', {
      p_attempt: {
        ...attemptFields,
        ...(decodedAudioPositions === undefined ? {} : { audio_positions: decodedAudioPositions }),
        settings: decodeAttemptSettings(rawSettings, () => log.warn(`ignoring unreadable settings on attempt id=${attemptId}`)),
        answers: answers.map((answer) => ({
          ...answer,
          answer: parseJsonText(answer.answer),
          is_correct: answer.is_correct === null ? null : answer.is_correct === 1,
        })),
        result: result === null ? null : { ...result, section_scores: parseJsonText(result.section_scores), detail: parseJsonText(result.detail) },
      },
    })
    throwIfError({ error })
    if (!EXAM_SAVE_OUTCOMES.has(data)) throw new Error(`Unexpected fc_exams_save_attempt result: ${String(data)}`)
    if (data === 'deferred') log.warn(`exam attempt deferred by the server id=${attemptId}`)
  }

  private async discardExamAttempt(attemptId: string): Promise<void> {
    const { error } = await this.supabase.rpc('fc_exams_discard_attempt', { p_attempt: attemptId })
    if (error !== null && error.code === UNKNOWN_ATTEMPT) return
    throwIfError({ error })
  }

  private async saveReadingPosition(database: AbstractPowerSyncDatabase, progressId: string): Promise<void> {
    const row = await database.getOptional<LocalReadingPositionRow>(selectReadingPositionToUpload.sql, [progressId])
    if (row === null) return
    const { data, error } = await this.supabase.rpc('fc_stories_save_reading_position', {
      p_story_id: row.story_id,
      p_chapter_id: row.chapter_id,
      p_paragraph_id: row.paragraph_id,
      p_char_offset: row.char_offset ?? 0,
      p_paragraph_position: row.paragraph_position,
      p_ratio: row.ratio ?? 0,
      p_read_chapter_ids: chapterIdsOf(row.read_chapter_ids),
      p_read_at: row.read_at,
    })
    throwIfError({ error })
    if (!READING_POSITION_OUTCOMES.has(data)) throw new Error(`Unexpected fc_stories_save_reading_position result: ${String(data)}`)
  }

  private async saveChapterPosition(database: AbstractPowerSyncDatabase, progressId: string): Promise<void> {
    const row = await database.getOptional<LocalChapterPositionRow>(selectChapterPositionToUpload.sql, [progressId])
    if (row === null) return
    const { data, error } = await this.supabase.rpc('fc_stories_save_chapter_position', {
      p_chapter_id: row.chapter_id,
      p_paragraph_id: row.paragraph_id,
      p_char_offset: row.char_offset ?? 0,
      p_paragraph_position: row.paragraph_position,
      p_ratio: row.ratio ?? 0,
      p_read_at: row.read_at,
    })
    throwIfError({ error })
    if (!READING_POSITION_OUTCOMES.has(data)) throw new Error(`Unexpected fc_stories_save_chapter_position result: ${String(data)}`)
  }

  private async saveExamMark(database: AbstractPowerSyncDatabase, markId: string): Promise<void> {
    const mark = await database.getOptional<LocalExamMarkRow>(selectExamMarkToUpload.sql, [markId])
    const [, versionId = '', ...ref] = markId.split(':')
    const { error } = await this.supabase.rpc('fc_exams_set_mark', {
      p_version: mark?.version_id ?? versionId,
      p_question_ref: mark?.question_ref ?? ref.join(':'),
      p_bookmarked: mark?.bookmarked === 1,
      p_note: mark?.note ?? '',
    })
    throwIfError({ error })
  }
}

function throwIfError(result: { error: PostgrestLikeError | null }): void {
  if (result.error !== null) {
    throw result.error
  }
}
