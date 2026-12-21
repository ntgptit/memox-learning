import { z } from 'zod'

import type { AnswerValue, AttemptMode, AttemptStatus, Skill } from '../domain/exam-model'
import { type AnswerRow, type AttemptRow as LocalAttemptRow, type ResultRow, type VersionRow } from '../domain/local-exam-server'
import { audioPositions, jsonObjects, parseStoredJson } from '../domain/stored-json'
import { RULE_VIOLATION } from './exam-attempts'

export const GRACE_MS = 10_000
export const MAX_TIME_MS = 86_400_000

export const ASSIGNMENT_NOT_OPEN = 'assignment_not_open'

export interface AssignmentStart {
  id: string
  mode: AttemptMode
  opensAt: string | null
  attemptId?: string
  serverNow?: Date | null
}

export class ExamRuleError extends Error {
  readonly code: string

  constructor(message: string, code: string = RULE_VIOLATION) {
    super(message)
    this.name = 'ExamRuleError'
    this.code = code
  }
}

export class ExamNotDownloadedError extends Error {
  readonly versionId: string

  constructor(versionId: string) {
    super('this exam is not downloaded on the device')
    this.name = 'ExamNotDownloadedError'
    this.versionId = versionId
  }
}

export type Write = [statement: string, parameters: unknown[]]

const optionalText = z.string().nullish().catch(null)
const examInfo = z.looseObject({ code: z.string().catch(''), title: z.string().catch(''), audio_mode: optionalText, kind: optionalText })
const formatInfo = z.looseObject({ code: z.string().catch(''), delivery: z.string().catch(''), name: z.string().catch('') })
const blueprint = z.looseObject({ version: z.number().optional().catch(undefined) }).nullable()
const answerValue = z.union([z.number(), z.string()]).nullable()

export interface VersionRecord {
  id: string
  exam_id: string
  version: number
  scale_id: string
  total_questions: number
  total_seconds: number
  published_at: string
  unpublished_at: string | null
  exam: string | null
  format: string | null
  sections: string | null
  blueprint: string | null
}

export type LocalVersion = VersionRow & { totalSeconds: number }

export const toVersion = (record: VersionRecord): LocalVersion => ({
  id: record.id,
  examId: record.exam_id,
  version: record.version,
  scaleId: record.scale_id,
  totalQuestions: record.total_questions,
  totalSeconds: record.total_seconds,
  publishedAt: record.published_at,
  unpublishedAt: record.unpublished_at,
  exam: parseStoredJson(examInfo, record.exam, { code: '', title: '' }),
  format: parseStoredJson(formatInfo, record.format, { code: '', delivery: '', name: '' }),
  sections: parseStoredJson(jsonObjects, record.sections, []),
  blueprintVersion: parseStoredJson(blueprint, record.blueprint, null)?.version ?? null,
})

export interface AttemptRecordRow {
  id: string
  version_id: string
  mode: AttemptMode
  skill: Skill | null
  status: AttemptStatus
  started_at: string
  deadline_at: string | null
  submitted_at: string | null
  last_activity_at: string
  received_at?: string | null
  assignment_status?: string | null
  last_question_ref?: string | null
  audio_positions?: string | null
  settings?: string | null
  active_ms?: number | null
  result_id: string | null
  total_score: number | null
  max_score: number | null
  correct_count: number | null
  answered_count: number | null
  question_count: number | null
  level: number | null
  duration_ms: number | null
  section_scores: string | null
  detail: string | null
  graded_at: string | null
  answered: number
}

export const toAttempt = (record: AttemptRecordRow): LocalAttemptRow => ({
  id: record.id,
  versionId: record.version_id,
  mode: record.mode,
  skill: record.skill,
  status: record.status,
  startedAt: record.started_at,
  deadlineAt: record.deadline_at,
  submittedAt: record.submitted_at,
  lastActivityAt: record.last_activity_at,
  receivedAt: record.received_at ?? null,
  lastQuestionRef: record.last_question_ref ?? null,
  audioPositions: parseStoredJson(audioPositions, record.audio_positions, {}),
  settings: record.settings ?? null,
  activeMs: record.active_ms ?? 0,
})

export const toResult = (record: AttemptRecordRow): ResultRow | null =>
  record.result_id === null
    ? null
    : {
        attemptId: record.id,
        totalScore: record.total_score ?? 0,
        maxScore: record.max_score ?? 0,
        correctCount: record.correct_count ?? 0,
        answeredCount: record.answered_count ?? 0,
        questionCount: record.question_count ?? 0,
        level: record.level,
        durationMs: record.duration_ms ?? 0,
        sectionScores: parseStoredJson(jsonObjects, record.section_scores, []),
        detail: parseStoredJson(jsonObjects, record.detail, []),
        gradedAt: record.graded_at ?? '',
      }

export interface AnswerRecord {
  question_ref: string
  answer: string | null
  time_ms: number
  checked_at: string | null
  is_correct: number | null
  saved_at: string
}

export const toAnswer = (record: AnswerRecord): AnswerRow => ({
  ref: record.question_ref,
  answer: parseStoredJson<AnswerValue | null>(answerValue, record.answer, null),
  timeMs: record.time_ms,
  checkedAt: record.checked_at,
  isCorrect: record.is_correct === null ? null : record.is_correct === 1,
  savedAt: record.saved_at,
})

export interface MarkRecordRow {
  version_id: string
  question_ref: string
  bookmarked: number
  note: string
  updated_at: string
}

