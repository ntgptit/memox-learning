import type { SupabaseClient } from '@supabase/supabase-js'

import { examKindOf, type AttemptMode, type AttemptStatus, type ExamFeatures, type ExamKind, type ExamSection, type Skill } from '../domain/exam-model'

export interface ExamFormat {
  id: string
  code: string
  name: string
  skills: readonly Skill[]
  levelMin: number | null
  levelMax: number | null
  examCount: number
}

export interface PublishedExam {
  examId: string
  versionId: string
  code: string
  title: string
  kind: ExamKind
  sections: readonly ExamSection[]
  features: ExamFeatures
  questionCount: number
  myAttempts: number
  myBest: { score: number; max: number } | null
  myOpenAttempts: number
}

export interface AttemptRow {
  attemptId: string
  examId: string
  examTitle: string
  versionId: string
  version: number
  isCurrentVersion: boolean
  mode: AttemptMode
  skill: Skill | null
  status: AttemptStatus
  startedAt: string
  deadlineAt: string | null
  submittedAt: string | null
  receivedAt?: string | null
  totalScore: number | null
  maxScore: number | null
  correctCount: number | null
  answeredCount: number
  questionCount: number
  level: number | null
  durationMs: number | null
  blueprintVersion?: number | null
  scaleVersion?: number | null
  practiceTimeLeftMs?: number | null
}

export interface SectionRecord {
  skill: Skill
  question_count: number
  duration_seconds: number
  max_score: number
}

export interface FeaturesRecord {
  explanations?: boolean
  transcripts?: boolean
  vocabulary_deck_id?: string | null
}

export const toSections = (records: readonly SectionRecord[] | null): ExamSection[] =>
  (records ?? []).map((record) => ({ skill: record.skill, questionCount: record.question_count, durationSeconds: record.duration_seconds, maxScore: record.max_score }))

export const toFeatures = (record: FeaturesRecord | null): ExamFeatures => ({
  explanations: record?.explanations === true,
  transcripts: record?.transcripts === true,
  vocabularyDeckId: record?.vocabulary_deck_id ?? null,
})

const numberOrNull = (value: number | string | null | undefined): number | null => (value === null || value === undefined ? null : Number(value))

interface FormatRecord {
  id: string
  code: string
  name: string
  skills: Skill[] | null
  level_min: number | null
  level_max: number | null
  exam_count: number | string
}

export async function listFormats(client: SupabaseClient): Promise<ExamFormat[]> {
  const { data, error } = await client.rpc('fc_exams_list_formats')
  if (error) throw error
  return toFormats(data)
}

export function toFormats(data: unknown): ExamFormat[] {
  return (data as FormatRecord[]).map((record) => ({
    id: record.id,
    code: record.code,
    name: record.name,
    skills: record.skills ?? [],
    levelMin: record.level_min,
    levelMax: record.level_max,
    examCount: Number(record.exam_count),
  }))
}

interface PublishedRecord {
  exam_id: string
  version_id: string
  code: string
  title: string
  kind?: string | null
  sections: SectionRecord[] | null
  features: FeaturesRecord | null
  question_count: number | string
  my_attempts: number | string | null
  my_best_score: number | null
  my_best_max: number | null
  my_open_attempts: number | string | null
}

export async function listPublished(client: SupabaseClient, formatId: string): Promise<PublishedExam[]> {
  const { data, error } = await client.rpc('fc_exams_list_published_exams', { p_format: formatId, p_limit: 100, p_offset: 0 })
  if (error) throw error
  return toPublished(data)
}

export function toPublished(data: unknown): PublishedExam[] {
  return (data as PublishedRecord[]).map((record) => ({
    examId: record.exam_id,
    versionId: record.version_id,
    code: record.code,
    title: record.title,
    kind: examKindOf(record.kind),
    sections: toSections(record.sections),
    features: toFeatures(record.features),
    questionCount: Number(record.question_count),
    myAttempts: Number(record.my_attempts ?? 0),
    myBest: record.my_best_score === null || record.my_best_max === null ? null : { score: record.my_best_score, max: record.my_best_max },
    myOpenAttempts: Number(record.my_open_attempts ?? 0),
  }))
}

export interface AttemptRecord {
  attempt_id: string
  exam_id?: string
  exam_title?: string
  version_id?: string | null
  version: number
  is_current_version?: boolean
  mode: AttemptMode
  skill: Skill | null
  status: AttemptStatus
  started_at: string
  deadline_at?: string | null
  submitted_at: string | null
  received_at?: string | null
  total_score: number | null
  max_score: number | null
  correct_count: number | null
  answered_count?: number | string | null
  question_count: number | string | null
  level: number | null
  duration_ms: number | string | null
  blueprint_version?: number | null
  scale_version?: number | null
  practice_time_left_ms?: number | null
}

export function toAttemptRow(record: AttemptRecord, fallback: { examId: string; examTitle: string }): AttemptRow {
  return {
    attemptId: record.attempt_id,
    examId: record.exam_id ?? fallback.examId,
    examTitle: record.exam_title ?? fallback.examTitle,
    versionId: record.version_id ?? '',
    version: record.version,
    isCurrentVersion: record.is_current_version ?? true,
    mode: record.mode,
    skill: record.skill,
    status: record.status,
    startedAt: record.started_at,
    deadlineAt: record.deadline_at ?? null,
    submittedAt: record.submitted_at,
    receivedAt: record.received_at ?? null,
    totalScore: record.total_score,
    maxScore: record.max_score,
    correctCount: record.correct_count,
    answeredCount: Number(record.answered_count ?? 0),
    questionCount: Number(record.question_count ?? 0),
    level: record.level,
    durationMs: numberOrNull(record.duration_ms),
    blueprintVersion: record.blueprint_version ?? null,
    scaleVersion: record.scale_version ?? null,
    practiceTimeLeftMs: numberOrNull(record.practice_time_left_ms),
  }
}

export interface AttemptFilter {
  formatId?: string
  examId?: string
  state?: 'open' | 'closed'
  limit?: number
}

export async function listMyAttempts(client: SupabaseClient, filter: AttemptFilter = {}): Promise<AttemptRow[]> {
  const { data, error } = await client.rpc('fc_exams_list_my_attempts', {
    p_format: filter.formatId ?? null,
    p_exam: filter.examId ?? null,
    p_state: filter.state ?? null,
    p_limit: filter.limit ?? 100,
    p_offset: 0,
  })
  if (error) throw error
  return (data as AttemptRecord[]).map((record) => toAttemptRow(record, { examId: '', examTitle: '' }))
}

export interface ExamHomeSummary {
  running: AttemptRow | null
  openExamCount: number
  closedAttemptCount: number
}

type AttemptPageRecord = AttemptRecord & { total: number | string }

export async function readExamHomeSummary(client: SupabaseClient): Promise<ExamHomeSummary> {
  const firstOf = (state: 'open' | 'closed') =>
    client.rpc('fc_exams_list_my_attempts', { p_format: null, p_exam: null, p_state: state, p_limit: 1, p_offset: 0 })
  const [formats, open, closed] = await Promise.all([listFormats(client), firstOf('open'), firstOf('closed')])
  if (open.error) throw open.error
  if (closed.error) throw closed.error
  const running = (open.data as AttemptPageRecord[])[0]
  const lastClosed = (closed.data as AttemptPageRecord[])[0]
  return {
    running: running === undefined ? null : toAttemptRow(running, { examId: '', examTitle: '' }),
    openExamCount: formats.reduce((sum, format) => sum + format.examCount, 0),
    closedAttemptCount: lastClosed === undefined ? 0 : Number(lastClosed.total),
  }
}

