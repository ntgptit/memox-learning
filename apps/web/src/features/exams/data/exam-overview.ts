import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

import { examKindOf, type AttemptMode, type AudioMode, type ExamFeatures, type ExamKind, type ExamSection, type Scope, type Skill } from '../domain/exam-model'
import { toAttemptRow, toFeatures, toSections, type AttemptRecord, type AttemptRow, type FeaturesRecord, type SectionRecord } from './exam-catalogue'

export interface ScopeFigures {
  scope: Scope
  closed: number
  best: number
  average: number
  trend: readonly { attemptId: string; submittedAt: string; totalScore: number; maxScore: number; level: number | null }[]
}

export interface ReviewPointer {
  number: number
  count: number
  attemptId: string | null
}

export interface OpenAttempt {
  attemptId: string
  mode: AttemptMode
  skill: Skill | null
  startedAt: string
  deadlineAt: string | null
  answered: number
}

export interface ExamOverview {
  examId: string
  title: string
  code: string
  kind: ExamKind
  formatId: string
  version: { id: string; number: number; open: boolean; sections: readonly ExamSection[]; features: ExamFeatures; questionCount: number; audioMode: AudioMode | null }
  stats: { attempts: number; closed: number; correct: number; answered: number; questions: number; durationMs: number; lastActivityAt: string | null }
  open: readonly OpenAttempt[]
  scopes: readonly ScopeFigures[]
  recent: readonly AttemptRow[]
  review: { hardest: ReviewPointer | null; mostSkipped: ReviewPointer | null }
  marks: { bookmarks: number; notes: number }
}

const pointer = z.object({ number: z.number(), count: z.number(), attempt_id: z.string().nullable() }).nullable()

const overviewPayload = z.object({
  exam: z.object({ id: z.string(), code: z.string(), title: z.string(), kind: z.string().nullable().optional() }),
  format: z.object({ id: z.string() }),
  version: z.object({
    id: z.string(),
    version: z.number(),
    open: z.boolean(),
    sections: z.array(z.unknown()),
    features: z.unknown(),
    question_count: z.number(),
    audio_mode: z.enum(['single', 'per_group', 'per_question']).nullable().optional().catch(null),
  }),
  stats: z.object({
    attempts: z.number(),
    closed: z.number(),
    correct: z.number(),
    answered: z.number(),
    questions: z.number(),
    duration_ms: z.number(),
    last_activity_at: z.string().nullable(),
  }),
  open: z.array(z.object({ attempt_id: z.string(), mode: z.enum(['practice', 'mock']), skill: z.enum(['listening', 'reading']).nullable(), started_at: z.string(), deadline_at: z.string().nullable(), answered: z.number() })),
  scopes: z.array(
    z.object({
      scope: z.enum(['full', 'listening', 'reading']),
      closed: z.number(),
      best: z.number(),
      average: z.number(),
      trend: z.array(z.object({ attempt_id: z.string(), submitted_at: z.string(), total_score: z.number(), max_score: z.number(), level: z.number().nullable() })).nullable(),
    }),
  ),
  recent: z.array(z.unknown()),
  review: z.object({ hardest: pointer, most_skipped: pointer }),
  marks: z.object({ bookmarks: z.number(), notes: z.number() }),
})

const toPointer = (record: z.infer<typeof pointer>): ReviewPointer | null => (record === null ? null : { number: record.number, count: record.count, attemptId: record.attempt_id })

export async function getOverview(client: SupabaseClient, examId: string): Promise<ExamOverview | null> {
  const { data, error } = await client.rpc('fc_exams_get_overview', { p_exam: examId })
  if (error) throw error
  return parseOverview(data)
}

export function parseOverview(data: unknown): ExamOverview | null {
  if (data === null) return null
  const record = overviewPayload.parse(data)
  const fallback = { examId: record.exam.id, examTitle: record.exam.title }
  const sections = toSections(record.version.sections as SectionRecord[])
  const open = record.open.map((attempt) => ({
    attemptId: attempt.attempt_id,
    mode: attempt.mode,
    skill: attempt.skill,
    startedAt: attempt.started_at,
    deadlineAt: attempt.deadline_at,
    answered: attempt.answered,
  }))
  const openById = new Map(open.map((attempt) => [attempt.attemptId, attempt]))
  const questionTotalFor = (skill: Skill | null) =>
    skill === null ? record.version.question_count : (sections.find((section) => section.skill === skill)?.questionCount ?? record.version.question_count)
  return {
    examId: record.exam.id,
    title: record.exam.title,
    code: record.exam.code,
    kind: examKindOf(record.exam.kind),
    formatId: record.format.id,
    version: {
      id: record.version.id,
      number: record.version.version,
      open: record.version.open,
      sections,
      features: toFeatures(record.version.features as FeaturesRecord | null),
      questionCount: record.version.question_count,
      audioMode: record.version.audio_mode ?? null,
    },
    stats: {
      attempts: record.stats.attempts,
      closed: record.stats.closed,
      correct: record.stats.correct,
      answered: record.stats.answered,
      questions: record.stats.questions,
      durationMs: record.stats.duration_ms,
      lastActivityAt: record.stats.last_activity_at,
    },
    open,
    scopes: record.scopes.map((scope) => ({
      scope: scope.scope,
      closed: scope.closed,
      best: scope.best,
      average: scope.average,
      trend: (scope.trend ?? []).map((point) => ({ attemptId: point.attempt_id, submittedAt: point.submitted_at, totalScore: point.total_score, maxScore: point.max_score, level: point.level })),
    })),
    recent: (record.recent as AttemptRecord[]).map((attempt) => {
      const row = toAttemptRow(attempt, fallback)
      if (row.status !== 'in_progress') return row
      const running = openById.get(row.attemptId)
      return {
        ...row,
        answeredCount: running !== undefined ? running.answered : row.answeredCount,
        questionCount: row.questionCount > 0 ? row.questionCount : questionTotalFor(row.skill),
      }
    }),
    review: { hardest: toPointer(record.review.hardest), mostSkipped: toPointer(record.review.most_skipped) },
    marks: record.marks,
  }
}
