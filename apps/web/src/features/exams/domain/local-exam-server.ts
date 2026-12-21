import { gradeAttempt, isAnswerCorrect, type GradedResult, type GradingQuestion, type ScoringBand } from './exam-grading'
import { parseAttemptSettings, serializeAttemptSettings } from './attempt-settings'
import type { AnswerValue } from './exam-model'
import { scopeGroups, scopeSections, type AnswerRow, type AttemptRow, type IndexRow, type Json, type JsonObject, type MarkRow, type ResultRow, type VersionContent, type VersionRow } from './local-exam-rows'

export function attemptJson(attempt: AttemptRow, examId: string): JsonObject {
  return {
    id: attempt.id,
    exam_id: examId,
    version_id: attempt.versionId,
    mode: attempt.mode,
    skill: attempt.skill,
    status: attempt.status,
    started_at: attempt.startedAt,
    deadline_at: attempt.deadlineAt,
    submitted_at: attempt.submittedAt,
    trial: false,
    last_question_ref: attempt.lastQuestionRef ?? null,
    audio_positions: attempt.audioPositions ?? {},
    settings: settingsJson(attempt.settings ?? null),
    active_ms: attempt.activeMs ?? 0,
  }
}

function settingsJson(text: string | null): JsonObject | null {
  if (text === null) return null
  const parsed = parseAttemptSettings(text)
  return parsed === null ? null : (JSON.parse(serializeAttemptSettings(parsed)) as JsonObject)
}

export function practiceTimeLimitMs(attempt: AttemptRow, snapshot: JsonObject): number | null {
  if (attempt.mode !== 'practice' || parseAttemptSettings(attempt.settings ?? null)?.practice?.timed !== true) return null
  return scopeSections(snapshot, attempt.skill).reduce<number>((total, section) => total + Number((section as JsonObject).duration_seconds ?? 0) * 1000, 0)
}

export function marksJson(marks: readonly MarkRow[], versionId: string): Json[] {
  return marks.filter((mark) => mark.versionId === versionId).map((mark) => ({ ref: mark.ref, bookmarked: mark.bookmarked, note: mark.note }))
}

export function isGroupFullyChecked(index: readonly IndexRow[], checkedRefs: ReadonlySet<string>, groupRef: string): boolean {
  const members = index.filter((item) => item.groupRef === groupRef)
  return members.length > 0 && members.every((item) => checkedRefs.has(item.ref))
}

export function questionKey(content: VersionContent, question: IndexRow, includeTranscript = true): { correct: Json; explanation: string; transcript: string } {
  const key = content.keys[question.ref]
  return { correct: key?.correct ?? null, explanation: key?.explanation ?? '', transcript: includeTranscript ? (content.transcripts[question.groupRef] ?? '') : '' }
}

export function attemptPayload(input: {
  attempt: AttemptRow
  version: VersionRow
  content: VersionContent
  index: readonly IndexRow[]
  answers: readonly AnswerRow[]
  marks: readonly MarkRow[]
  now: string
}): JsonObject {
  const { attempt, version, content, index, answers, marks, now } = input
  const byRef = new Map(index.map((question) => [question.ref, question]))
  const checkedRefs = new Set(answers.filter((answer) => answer.checkedAt !== null).map((answer) => answer.ref))
  return {
    attempt: { ...attemptJson(attempt, version.examId), time_limit_ms: practiceTimeLimitMs(attempt, content.snapshot) },
    server_now: now,
    exam: version.exam,
    format: version.format,
    version: version.version,
    sections: scopeSections(content.snapshot, attempt.skill),
    groups: scopeGroups(content.snapshot, attempt.skill),
    answers: answers.flatMap((answer) => {
      const question = byRef.get(answer.ref)
      if (question === undefined) return []
      const base: JsonObject = { ref: answer.ref, answer: answer.answer, time_ms: answer.timeMs, checked: answer.checkedAt !== null, is_correct: answer.isCorrect }
      if (answer.checkedAt === null) return [base]
      const key = questionKey(content, question, attempt.status !== 'in_progress' || isGroupFullyChecked(index, checkedRefs, question.groupRef))
      return [{ ...base, correct: key.correct, explanation: key.explanation, transcript: key.transcript }]
    }),
    marks: marksJson(marks, version.id),
  }
}

export function gradingQuestions(content: VersionContent, index: readonly IndexRow[]): GradingQuestion[] {
  return index.map((question) => ({ ...question, correct: content.keys[question.ref]?.correct ?? null }))
}

export function checkAnswerAgainstKey(content: VersionContent, question: IndexRow, answer: AnswerValue): boolean {
  return isAnswerCorrect(question.type, content.keys[question.ref]?.correct ?? null, answer)
}

export function gradeLocalAttempt(input: {
  attempt: AttemptRow
  status: 'submitted' | 'expired'
  closedAt: string
  content: VersionContent
  index: readonly IndexRow[]
  answers: readonly AnswerRow[]
  bands: readonly ScoringBand[]
}): GradedResult {
  const { attempt, closedAt, content, index, answers, bands } = input
  return gradeAttempt(
    { mode: attempt.mode, skill: attempt.skill, startedAtMs: Date.parse(attempt.startedAt), closedAtMs: Date.parse(closedAt) },
    gradingQuestions(content, index),
    new Map(answers.map((answer) => [answer.ref, { answer: answer.answer, timeMs: answer.timeMs }])),
    bands,
  )
}

export function resultRowOf(attemptId: string, result: GradedResult, gradedAt: string): ResultRow {
  return {
    attemptId,
    totalScore: result.totalScore,
    maxScore: result.maxScore,
    correctCount: result.correctCount,
    answeredCount: result.answeredCount,
    questionCount: result.questionCount,
    level: result.level,
    durationMs: result.durationMs,
    sectionScores: result.sections.map((section) => ({
      skill: section.skill,
      score: section.score,
      max_score: section.maxScore,
      correct: section.correct,
      total: section.total,
      answered: section.answered,
      time_ms: section.timeMs,
    })),
    detail: result.detail.map((question) => ({
      ref: question.ref,
      number: question.number,
      skill: question.skill,
      answer: question.answer,
      answered: question.answered,
      correct: question.correct,
      points: question.points,
      awarded: question.awarded,
      time_ms: question.timeMs,
    })),
    gradedAt,
  }
}

export function resultPayload(input: {
  attempt: AttemptRow
  result: ResultRow
  version: VersionRow
  scaleVersion: number
  bands: readonly ScoringBand[]
  content: VersionContent
  index: readonly IndexRow[]
  marks: readonly MarkRow[]
}): JsonObject {
  const { attempt, result, version, scaleVersion, bands, content, index, marks } = input
  const inScope = new Set(index.filter((question) => attempt.skill === null || question.skill === attempt.skill).map((question) => question.groupRef))
  return {
    attempt: { ...attemptJson(attempt, version.examId), time_limit_ms: practiceTimeLimitMs(attempt, content.snapshot) },
    exam: version.exam,
    format: version.format,
    version: version.version,
    is_current_version: version.unpublishedAt === null,
    blueprint_version: version.blueprintVersion ?? 1,
    scale_version: scaleVersion,
    result: {
      total_score: result.totalScore,
      max_score: result.maxScore,
      correct_count: result.correctCount,
      answered_count: result.answeredCount,
      question_count: result.questionCount,
      level: result.level,
      duration_ms: result.durationMs,
      graded_at: result.gradedAt,
      sections: result.sectionScores,
    },
    bands: bands.map((band) => ({ level: band.level, min_total: band.minTotal })),
    questions: result.detail.map((item) => {
      const key = content.keys[String(item.ref)]
      return { ...item, right_answer: key?.correct ?? null, explanation: key?.explanation ?? '' }
    }),
    transcripts: Object.fromEntries(Object.entries(content.transcripts).filter(([groupRef]) => inScope.has(groupRef))),
    groups: scopeGroups(content.snapshot, attempt.skill),
    marks: marksJson(marks, version.id),
    section_budgets: scopeSections(content.snapshot, attempt.skill).map((section) => {
      const fields = section as JsonObject
      return { skill: String(fields.skill ?? ''), duration_seconds: Number(fields.duration_seconds ?? 0) }
    }),
  }
}

export * from './local-exam-overview'
export * from './local-exam-records'
export * from './local-exam-rows'
