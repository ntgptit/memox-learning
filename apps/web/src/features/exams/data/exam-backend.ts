import type { SupabaseClient } from '@supabase/supabase-js'

import type { SqlDatabase } from '@/shared/lib/sql-database'

import type { AttemptSettings } from '../domain/attempt-settings'
import type { AnswerValue, AttemptMode, AttemptPayload, AttemptResult, AttemptStatus, Skill } from '../domain/exam-model'
import type { CheckOutcome, SaveStatus } from '../domain/exam-payloads'
import type { ProgressPoint } from '../domain/result-summary'
import type { ReadinessData } from '../domain/local-readiness'
import * as rpc from './exam-attempts'
import * as catalogue from './exam-catalogue'
import * as history from './exam-history'
import * as overview from './exam-overview'
import type { AttemptFilter, AttemptRow, ExamFormat, ExamHomeSummary, PublishedExam } from './exam-catalogue'
import type { ExamOverview } from './exam-overview'
import type { MarkRow } from './exam-history'
import type { ServerClock } from '../domain/server-clock'
import { createRecentFormat, type ExamVisit } from './recent-format'
import { ASSIGNMENT_NOT_OPEN, createLocalExamStore, ExamNotDownloadedError, ExamRuleError } from './exam-local-store'

export interface ExamBackend {
  listFormats(): Promise<ExamFormat[]>
  listPublished(formatId: string): Promise<PublishedExam[]>
  listMyAttempts(filter?: AttemptFilter): Promise<AttemptRow[]>
  readHomeSummary(): Promise<ExamHomeSummary>
  getProgress(formatId: string): Promise<ProgressPoint[]>
  readReadiness?: (formatIds: readonly string[]) => Promise<Record<string, ReadinessData>>
  readRecentFormat?: () => Promise<string | null>
  rememberFormat?: (visit: ExamVisit) => Promise<string | null>
  getOverview(examId: string): Promise<ExamOverview | null>
  listMyMarks(examId: string): Promise<MarkRow[]>
  startAttempt(versionId: string, mode: AttemptMode, skill: Skill | null, assignment?: AssignmentAttempt, settings?: AttemptSettings): Promise<AttemptPayload>
  getAttempt(attemptId: string): Promise<AttemptPayload>
  saveAnswer(attemptId: string, ref: string, answer: AnswerValue | null, timeMs: number): Promise<SaveStatus>
  saveAnswerTime?: (attemptId: string, ref: string, timeMs: number) => Promise<SaveStatus>
  checkAnswer(attemptId: string, ref: string, answer: AnswerValue, timeMs: number): Promise<CheckOutcome>
  submitAttempt(attemptId: string): Promise<AttemptStatus>
  extendDeadline?: (attemptId: string, deltaMs: number) => Promise<string | null>
  raiseDeadline?: (attemptId: string, deadlineAt: string) => Promise<string | null>
  saveActiveTime?: (attemptId: string, activeMs: number) => Promise<void>
  saveResumeState?: (attemptId: string, lastQuestionRef: string | null, audioPositions: Record<string, number>) => Promise<void>
  discardAttempt(attemptId: string): Promise<void>
  getResult(attemptId: string): Promise<AttemptResult>
  setMark(versionId: string, ref: string, bookmarked: boolean, note: string): Promise<void>
  watch?: (onChange: () => void) => () => void
}

export function createServerExamBackend(client: SupabaseClient): ExamBackend {
  return {
    listFormats: () => catalogue.listFormats(client),
    listPublished: (formatId) => catalogue.listPublished(client, formatId),
    listMyAttempts: (filter) => catalogue.listMyAttempts(client, filter),
    readHomeSummary: () => catalogue.readExamHomeSummary(client),
    getProgress: (formatId) => history.getProgress(client, formatId),
    getOverview: (examId) => overview.getOverview(client, examId),
    listMyMarks: (examId) => history.listMyMarks(client, examId),
    startAttempt: (versionId, mode, skill, assignment) => {
      if (assignment !== undefined) return Promise.reject(new Error('a trial attempt never belongs to an assignment'))
      return rpc.startAttempt(client, versionId, mode, skill)
    },
    getAttempt: (attemptId) => rpc.getAttempt(client, attemptId),
    saveAnswer: (attemptId, ref, answer, timeMs) => rpc.saveAnswer(client, attemptId, ref, answer, timeMs),
    checkAnswer: (attemptId, ref, answer, timeMs) => rpc.checkAnswer(client, attemptId, ref, answer, timeMs),
    submitAttempt: (attemptId) => rpc.submitAttempt(client, attemptId),
    discardAttempt: (attemptId) => rpc.discardAttempt(client, attemptId),
    getResult: (attemptId) => rpc.getResult(client, attemptId),
    setMark: (versionId, ref, bookmarked, note) => rpc.setMark(client, versionId, ref, bookmarked, note),
  }
}

export const EXAM_TABLES = [
  'exam_formats',
  'exams',
  'exam_versions',
  'exam_scoring_scales',
  'exam_scoring_bands',
  'exam_version_contents',
  'exam_version_keys',
  'exam_version_transcripts',
  'exam_version_index',
  'exam_attempts',
  'exam_attempt_answers',
  'exam_results',
  'exam_question_marks',
] as const

export interface DeviceExamBackendOptions {
  database: SqlDatabase
  userId: string
  fetchContent?: (versionId: string) => Promise<void>
  watch?: ExamBackend['watch']
  now?: () => Date
  registerAttempt?: (attemptId: string, assignmentId: string) => Promise<{ registeredAt: string; note: string | null }>
  serverClock?: ServerClock
}

export interface AssignmentAttempt {
  id: string
  mode: AttemptMode
  opensAt: string | null
}

export function createDeviceExamBackend({ database, userId, fetchContent, watch, now, registerAttempt, serverClock }: DeviceExamBackendOptions): ExamBackend {
  const store = createLocalExamStore(database, userId, now)
  const recentFormat = createRecentFormat(database, userId)

  async function startAssignmentAttempt(versionId: string, mode: AttemptMode, skill: Skill | null, assignment: AssignmentAttempt, settings?: AttemptSettings): Promise<AttemptPayload> {
    const attemptId = crypto.randomUUID()
    if (registerAttempt !== undefined) {
      try {
        const registered = await registerAttempt(attemptId, assignment.id)
        serverClock?.anchor(registered.registeredAt)
        if (registered.note === 'not_open') throw new ExamRuleError('the assignment is not open yet', ASSIGNMENT_NOT_OPEN)
        if (registered.note !== null) throw new ExamRuleError('the assignment is not available', '23514')
      } catch (error) {
        if (error instanceof ExamRuleError) throw error
      }
    }
    return store.startAttempt(versionId, mode, skill, { ...assignment, attemptId, serverNow: serverClock?.now() ?? null }, settings)
  }

  async function withContent<T>(read: () => Promise<T>): Promise<T> {
    try {
      return await read()
    } catch (error) {
      if (!(error instanceof ExamNotDownloadedError) || fetchContent === undefined) throw error
      await fetchContent(error.versionId)
      return read()
    }
  }

  return {
    listFormats: () => store.listFormats(),
    listPublished: (formatId) => store.listPublished(formatId),
    listMyAttempts: (filter) => store.listMyAttempts(filter),
    readHomeSummary: () => store.readHomeSummary(),
    getProgress: (formatId) => store.getProgress(formatId),
    readReadiness: (formatIds) => store.readReadiness(formatIds),
    readRecentFormat: () => recentFormat.read(),
    rememberFormat: (visit) => recentFormat.remember(visit),
    getOverview: (examId) => store.getOverview(examId),
    listMyMarks: (examId) => store.listMyMarks(examId),
    startAttempt: (versionId, mode, skill, assignment, settings) =>
      assignment === undefined ? store.startAttempt(versionId, mode, skill, undefined, settings) : startAssignmentAttempt(versionId, mode, skill, assignment, settings),
    getAttempt: (attemptId) => withContent(() => store.getAttempt(attemptId)),
    saveAnswer: (attemptId, ref, answer, timeMs) => withContent(() => store.saveAnswer(attemptId, ref, answer, timeMs)),
    saveAnswerTime: (attemptId, ref, timeMs) => withContent(() => store.saveAnswerTime(attemptId, ref, timeMs)),
    checkAnswer: (attemptId, ref, answer, timeMs) => withContent(() => store.checkAnswer(attemptId, ref, answer, timeMs)),
    submitAttempt: (attemptId) => withContent(() => store.submitAttempt(attemptId)),
    extendDeadline: (attemptId, deltaMs) => store.extendDeadline(attemptId, deltaMs),
    raiseDeadline: (attemptId, deadlineAt) => store.raiseDeadline(attemptId, deadlineAt),
    saveActiveTime: (attemptId, activeMs) => store.saveActiveTime(attemptId, activeMs),
    saveResumeState: (attemptId, lastQuestionRef, audioPositions) => store.saveResumeState(attemptId, lastQuestionRef, audioPositions),
    discardAttempt: (attemptId) => store.discardAttempt(attemptId),
    getResult: (attemptId) => withContent(() => store.getResult(attemptId)),
    setMark: (versionId, ref, bookmarked, note) => store.setMark(versionId, ref, bookmarked, note),
    watch,
  }
}
