import { DomainError } from '@/shared/lib/errors'
import { newId } from '@/shared/lib/ids'
import type { SqlDatabase, SqlExecutor } from '@/shared/lib/sql-database'

import {
  NEW_LEARNING_MODE,
  NEW_LEARNING_STATE_VERSION,
  createNewLearningState,
  parseStudySessionState,
  type LearningScope,
  type NewLearningState,
} from '../domain/session-state'
import type { NewLearningStep } from '../domain/new-learning-flow'
import { FIRST_REVISION, nextLocalRevision, type StudySessionStatus } from '../domain/session-revision'
import { watchAll, type WatchableDatabase } from '@/infrastructure/powersync/sql-statement'
import { selectStudySessionStamp, updateStudySessionCompleted, deleteStudySession, insertStudySession, selectOpenStudySession, selectOpenStudySessions, selectStudySessionVersion, updateStudySessionState } from './statements'

export interface ResumableSession {
  id: string
  status: Exclude<StudySessionStatus, 'completed'>
  revision: number
  state: NewLearningState
  startedAt: string
  updatedAt: string
}

interface StudySessionRow {
  id: string
  study_mode: string
  status: StudySessionStatus
  state_schema_version: number
  state: string
  revision: number
  started_at: string
  updated_at: string
}

export interface SaveOptions {
  status?: Exclude<StudySessionStatus, 'completed'>
  withProgress?: (transaction: SqlExecutor) => Promise<void>
}

export interface SessionStamp {
  revision: number
  status: StudySessionStatus
  state: NewLearningState
}

export class StudySessionNotFoundError extends DomainError {
  readonly code = 'study_session.not_found'

  constructor(sessionId: string) {
    super(`Study session ${sessionId} does not exist locally`)
  }
}

export class StudySessionClosedError extends DomainError {
  readonly code = 'study_session.closed'

  constructor(sessionId: string) {
    super(`Study session ${sessionId} is already completed`)
  }
}

export class InvalidStudySessionStateError extends DomainError {
  readonly code = 'study_session.invalid_state'
  readonly issues: string[]

  constructor(issues: string[]) {
    super(`Invalid study session state: ${issues.join('; ')}`)
    this.issues = issues
  }
}

export class StudySessionRepository {
  private readonly database: SqlDatabase
  private readonly clock: () => Date
  private readonly newId: () => string

  constructor(
    database: SqlDatabase,
    clock: () => Date = () => new Date(),
    createId: () => string = newId,
  ) {
    this.database = database
    this.clock = clock
    this.newId = createId
  }

  async findResumable(): Promise<ResumableSession | null> {
    const rows = await this.database.getAll<StudySessionRow>(
      selectOpenStudySessions.sql,
      [NEW_LEARNING_MODE],
    )
    for (const row of rows) {
      const session = toResumableSession(row)
      if (session !== null) return session
    }
    return null
  }

  async getOpen(sessionId: string): Promise<ResumableSession | null> {
    const row = await this.database.getOptional<StudySessionRow>(
      selectOpenStudySession.sql,
      [sessionId],
    )
    return row === null ? null : toResumableSession(row)
  }

  async start(ownerId: string, scope: LearningScope, queue: readonly string[], steps?: readonly NewLearningStep[]): Promise<ResumableSession> {
    const state = createNewLearningState(scope, queue, steps)
    const now = this.clock().toISOString()
    const id = this.newId()
    await this.database.execute(
      insertStudySession.sql,
      [id, ownerId, NEW_LEARNING_MODE, NEW_LEARNING_STATE_VERSION, JSON.stringify(state), FIRST_REVISION, now, now, now],
    )
    return { id, status: 'active', revision: FIRST_REVISION, state, startedAt: now, updatedAt: now }
  }

  async save(sessionId: string, state: NewLearningState, options: SaveOptions = {}): Promise<number> {
    const validated = validate(state)
    return this.database.writeTransaction(async (transaction) => {
      const current = await this.requireOpenSession(transaction, sessionId)
      const revision = nextLocalRevision(current.revision)
      await transaction.execute(
        updateStudySessionState.sql,
        [JSON.stringify(validated), options.status ?? current.status, revision, this.clock().toISOString(), sessionId, NEW_LEARNING_STATE_VERSION],
      )
      if (options.withProgress !== undefined) {
        await options.withProgress(transaction)
      }
      return revision
    })
  }

  async complete(sessionId: string, finalState: NewLearningState): Promise<number> {
    const validated = validate(finalState)
    return this.database.writeTransaction(async (transaction) => {
      const current = await this.requireOpenSession(transaction, sessionId)
      const revision = nextLocalRevision(current.revision)
      const now = this.clock().toISOString()
      await transaction.execute(
        updateStudySessionCompleted.sql,
        [JSON.stringify(validated), revision, now, now, sessionId, NEW_LEARNING_STATE_VERSION],
      )
      return revision
    })
  }

  async *watchStamp(sessionId: string, signal?: AbortSignal): AsyncGenerator<SessionStamp | null, void, undefined> {
    if (!('watch' in this.database)) return
    const watchable = this.database as unknown as WatchableDatabase
    for await (const rows of watchAll(watchable, selectStudySessionStamp, [sessionId], signal === undefined ? {} : { signal })) {
      const row = rows[0]
      if (row === undefined) {
        yield null
        continue
      }
      const stamp = toStamp(row)
      if (stamp !== null) yield stamp
    }
  }

  async discard(sessionId: string): Promise<void> {
    await this.database.execute(deleteStudySession.sql, [sessionId])
  }

  private async requireOpenSession(transaction: SqlExecutor, sessionId: string): Promise<{ revision: number; status: Exclude<StudySessionStatus, 'completed'> }> {
    const row = await transaction.getOptional<{ revision: number; status: StudySessionStatus }>(
      selectStudySessionVersion.sql,
      [sessionId],
    )
    if (row === null) throw new StudySessionNotFoundError(sessionId)
    if (row.status === 'completed') throw new StudySessionClosedError(sessionId)
    return { revision: row.revision, status: row.status }
  }
}

function validate(state: NewLearningState): NewLearningState {
  const parsed = parseStudySessionState(NEW_LEARNING_MODE, NEW_LEARNING_STATE_VERSION, state)
  if (!parsed.ok) throw new InvalidStudySessionStateError(parsed.error)
  return parsed.value
}

function toStamp(row: { study_mode: string; state_schema_version: number; status: StudySessionStatus; revision: number; state: string }): SessionStamp | null {
  let raw: unknown
  try {
    raw = JSON.parse(row.state)
  } catch {
    return null
  }
  const parsed = parseStudySessionState(row.study_mode, row.state_schema_version, raw)
  return parsed.ok ? { revision: Number(row.revision), status: row.status, state: parsed.value } : null
}

function toResumableSession(row: StudySessionRow): ResumableSession | null {
  if (row.status === 'completed') return null
  let raw: unknown
  try {
    raw = JSON.parse(row.state)
  } catch {
    return null
  }
  const parsed = parseStudySessionState(row.study_mode, row.state_schema_version, raw)
  if (!parsed.ok) return null
  return {
    id: row.id,
    status: row.status,
    revision: row.revision,
    state: parsed.value,
    startedAt: row.started_at,
    updatedAt: row.updated_at,
  }
}
