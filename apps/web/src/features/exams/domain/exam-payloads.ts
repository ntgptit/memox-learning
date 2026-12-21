import { z } from 'zod'

import { audioPositions } from './stored-json'

import { parseAttemptSettings } from './attempt-settings'
import type { AttemptInfo, AttemptPayload, AttemptResult, ExamGroup, ExamSection, Mark, RightAnswer, SavedAnswer, Skill } from './exam-model'

const skill = z.enum(['listening', 'reading'])
const media = z.object({ id: z.string(), kind: z.string() }).nullable()
const answerValue = z.union([z.number(), z.string()])
const rightAnswer = z.union([z.number(), z.array(z.string())])

const option = z.object({ position: z.number().int(), body: z.string(), media })
const optionColumns = z.union([z.literal(1), z.literal(2), z.literal(4)])
const question = z
  .object({
    ref: z.string(),
    number: z.number().int(),
    type: z.enum(['mcq', 'fill']),
    prompt: z.string(),
    points: z.number(),
    media,
    options: z.array(option),
    stem_boxes: z.array(z.string()).optional(),
    option_columns: optionColumns.optional(),
  })
  .transform(({ stem_boxes, option_columns, ...rest }) => ({ ...rest, stemBoxes: stem_boxes ?? [], optionColumns: option_columns ?? 1 }))
const example = z.object({ stem: z.string(), options: z.array(z.string()), answer: z.number().int().nullable() })
const groupFormat = z
  .object({
    code: z.string(),
    option_style: z.enum(['text', 'image']),
    prompt_mode: z.enum(['shown', 'hidden']),
    option_kind: z.enum(['text', 'image', 'image_text']).optional(),
  })
  .transform(({ option_style, prompt_mode, option_kind, code }) => ({
    code,
    optionStyle: option_style,
    promptMode: prompt_mode,
    optionKind: option_kind ?? option_style,
  }))
const group = z
  .object({
    ref: z.string(),
    skill,
    kind: z.enum(['passage', 'audio', 'none']),
    body: z.string(),
    media,
    audio_start_ms: z.number().int().nonnegative().optional(),
    instruction: z.string().optional(),
    example: example.nullable().optional(),
    format: groupFormat.nullable().optional(),
    show_together: z.boolean().optional(),
    questions: z.array(question),
  })
  .transform(({ audio_start_ms, instruction, example: sample, format, show_together, ...rest }) => ({
    ...rest,
    audioStartMs: audio_start_ms ?? null,
    instruction: instruction ?? '',
    example: sample ?? null,
    format: format ?? null,
    showTogether: show_together === true,
  }))
const section = z.object({ skill, question_count: z.number(), duration_seconds: z.number(), max_score: z.number() })
const mark = z.object({ ref: z.string(), bookmarked: z.boolean(), note: z.string() })
const exam = z.object({ code: z.string(), title: z.string() })

const attempt = z.object({
  id: z.string(),
  exam_id: z.string(),
  version_id: z.string(),
  mode: z.enum(['practice', 'mock']),
  skill: skill.nullable(),
  status: z.enum(['in_progress', 'submitted', 'expired']),
  started_at: z.string(),
  deadline_at: z.string().nullable(),
  submitted_at: z.string().nullable(),
  trial: z.boolean().optional(),
  last_question_ref: z.string().nullable().optional(),
  audio_positions: audioPositions,
  settings: z.unknown().nullable().optional(),
  active_ms: z.number().optional(),
  time_limit_ms: z.number().nullable().optional(),
})

const savedAnswer = z.object({
  ref: z.string(),
  answer: answerValue.nullable(),
  time_ms: z.number(),
  checked: z.boolean(),
  is_correct: z.boolean().nullable(),
  correct: rightAnswer.optional(),
  explanation: z.string().optional(),
  transcript: z.string().optional(),
})

const attemptPayload = z.object({
  attempt,
  server_now: z.string(),
  exam,
  format: z.object({ name: z.string().optional() }).nullable().optional(),
  sections: z.array(section),
  groups: z.array(group),
  answers: z.array(savedAnswer),
  marks: z.array(mark),
})

const sectionScore = z.object({
  skill,
  score: z.number(),
  max_score: z.number(),
  correct: z.number(),
  total: z.number(),
  answered: z.number(),
  time_ms: z.number(),
})

const resultQuestion = z.object({
  ref: z.string(),
  number: z.number().int(),
  skill,
  answer: answerValue.nullable(),
  answered: z.boolean(),
  correct: z.boolean(),
  points: z.number(),
  awarded: z.number(),
  time_ms: z.number(),
  right_answer: rightAnswer,
  explanation: z.string(),
})

const resultPayload = z.object({
  attempt,
  exam,
  version: z.number(),
  is_current_version: z.boolean(),
  blueprint_version: z.number(),
  scale_version: z.number(),
  result: z.object({
    total_score: z.number(),
    max_score: z.number(),
    correct_count: z.number(),
    answered_count: z.number(),
    question_count: z.number(),
    level: z.number().nullable(),
    duration_ms: z.number(),
    sections: z.array(sectionScore),
  }),
  bands: z.array(z.object({ level: z.number(), min_total: z.number() })).default([]),
  questions: z.array(resultQuestion),
  transcripts: z.record(z.string(), z.string()),
  groups: z.array(group),
  marks: z.array(mark),
  section_budgets: z.array(z.object({ skill: z.string(), duration_seconds: z.number() })).default([]),
})

const checkResult = z.discriminatedUnion('status', [
  z.object({ status: z.literal('closed') }),
  z.object({
    status: z.literal('checked'),
    answer: answerValue,
    is_correct: z.boolean(),
    correct: rightAnswer,
    explanation: z.string(),
    transcript: z.string(),
  }),
])

function attemptInfo(record: z.infer<typeof attempt>): AttemptInfo {
  return {
    id: record.id,
    examId: record.exam_id,
    versionId: record.version_id,
    mode: record.mode,
    skill: record.skill,
    status: record.status,
    startedAt: record.started_at,
    deadlineAt: record.deadline_at,
    submittedAt: record.submitted_at,
    trial: record.trial === true,
    lastQuestionRef: record.last_question_ref ?? null,
    audioPositions: record.audio_positions ?? {},
    settings: parseAttemptSettings(record.settings ?? null),
    activeMs: record.active_ms ?? 0,
    timeLimitMs: record.time_limit_ms ?? null,
  }
}

function sections(records: readonly z.infer<typeof section>[]): ExamSection[] {
  return records.map((record) => ({ skill: record.skill, questionCount: record.question_count, durationSeconds: record.duration_seconds, maxScore: record.max_score }))
}

function toSavedAnswer(record: z.infer<typeof savedAnswer>): SavedAnswer {
  const revealed = record.checked && record.correct !== undefined ? { rightAnswer: record.correct as RightAnswer, explanation: record.explanation ?? '', transcript: record.transcript ?? '' } : null
  return { ref: record.ref, answer: record.answer, timeMs: record.time_ms, checked: record.checked, isCorrect: record.is_correct, revealed }
}

export function parseAttemptPayload(data: unknown): AttemptPayload {
  const record = attemptPayload.parse(data)
  return {
    attempt: attemptInfo(record.attempt),
    serverNow: record.server_now,
    exam: record.exam,
    formatName: record.format?.name ?? null,
    sections: sections(record.sections),
    groups: record.groups satisfies ExamGroup[],
    answers: record.answers.map(toSavedAnswer),
    marks: record.marks satisfies Mark[],
  }
}

function sectionBudgetsOf(records: readonly { skill: string; duration_seconds: number }[]): Partial<Record<Skill, number>> {
  const budgets: Partial<Record<Skill, number>> = {}
  for (const record of records) {
    const parsed = skill.safeParse(record.skill)
    if (parsed.success) budgets[parsed.data] = (budgets[parsed.data] ?? 0) + record.duration_seconds
  }
  return budgets
}

export function parseAttemptResult(data: unknown): AttemptResult {
  const record = resultPayload.parse(data)
  return {
    attempt: attemptInfo(record.attempt),
    exam: record.exam,
    version: record.version,
    isCurrentVersion: record.is_current_version,
    blueprintVersion: record.blueprint_version,
    scaleVersion: record.scale_version,
    totalScore: record.result.total_score,
    maxScore: record.result.max_score,
    correctCount: record.result.correct_count,
    answeredCount: record.result.answered_count,
    questionCount: record.result.question_count,
    level: record.result.level,
    levelBands: record.bands.map((band) => ({ level: band.level, minTotal: band.min_total })),
    durationMs: record.result.duration_ms,
    sectionBudgets: sectionBudgetsOf(record.section_budgets),
    sections: record.result.sections.map((score) => ({
      skill: score.skill,
      score: score.score,
      maxScore: score.max_score,
      correct: score.correct,
      total: score.total,
      answered: score.answered,
      timeMs: score.time_ms,
    })),
    questions: record.questions.map((item) => ({
      ref: item.ref,
      number: item.number,
      skill: item.skill,
      answer: item.answer,
      answered: item.answered,
      correct: item.correct,
      points: item.points,
      awarded: item.awarded,
      timeMs: item.time_ms,
      rightAnswer: item.right_answer,
      explanation: item.explanation,
    })),
    transcripts: record.transcripts,
    groups: record.groups satisfies ExamGroup[],
    marks: record.marks satisfies Mark[],
  }
}

export type SaveStatus = 'saved' | 'closed' | 'expired' | 'locked'

export function parseSaveStatus(data: unknown): SaveStatus {
  return z.object({ status: z.enum(['saved', 'closed', 'expired', 'locked']) }).parse(data).status
}

export type CheckOutcome = { status: 'closed' } | { status: 'checked'; answer: number | string; isCorrect: boolean; rightAnswer: RightAnswer; explanation: string; transcript: string }

export function parseCheckOutcome(data: unknown): CheckOutcome {
  const record = checkResult.parse(data)
  if (record.status === 'closed') return record
  return { status: 'checked', answer: record.answer, isCorrect: record.is_correct, rightAnswer: record.correct, explanation: record.explanation, transcript: record.transcript }
}

export function parseExamGroups(data: unknown): ExamGroup[] {
  return z.array(group).parse(data) satisfies ExamGroup[]
}
