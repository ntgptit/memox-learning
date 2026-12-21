import type { AnswerValue } from '../domain/exam-model'
import { gradeLocalAttempt, resultRowOf, type AttemptRow as LocalAttemptRow } from '../domain/local-exam-server'
import { ExamRuleError, MAX_TIME_MS, type AttemptRecordRow, type Write } from './exam-local-rows'
import type { createLocalReads } from './exam-local-reads'
import { planMistakeWrites } from './exam-mistake-store'
import * as sql from './statements'

export interface WriteContext {
  reads: ReturnType<typeof createLocalReads>
  userId: string
  iso: () => string
}

export async function closeWrites({ reads, userId, iso }: WriteContext, attempt: LocalAttemptRow, status: 'submitted' | 'expired'): Promise<Write[]> {
  const found = await reads.version(attempt.versionId)
  if (found === null) throw new ExamRuleError('unknown exam version', '22023')
  const closedAt = status === 'expired' && attempt.deadlineAt !== null ? attempt.deadlineAt : iso()
  const graded = gradeLocalAttempt({
    attempt,
    status,
    closedAt,
    content: await reads.requireContent(attempt.versionId),
    index: await reads.index(attempt.versionId),
    answers: await reads.answers(attempt.id),
    bands: (await reads.bands()).filter((band) => band.scaleId === found.scaleId),
  })
  const result = resultRowOf(attempt.id, graded, iso())
  const missed = graded.detail.filter((question) => question.answered && !question.correct).map((question) => ({ questionRef: question.ref, skill: question.skill }))
  const mistakeWrites = missed.length === 0 ? [] : planMistakeWrites(await reads.mistakeVault(userId), userId, found.examId, attempt.versionId, missed, iso())
  return [
    [sql.updateExamAttemptClose.sql, [attempt.id, status, closedAt]],
    [sql.insertExamResult.sql, [
    attempt.id,
    userId,
    found.scaleId,
    result.totalScore,
    result.maxScore,
    result.correctCount,
    result.answeredCount,
    result.questionCount,
    result.level,
    result.durationMs,
    JSON.stringify(result.sectionScores),
    JSON.stringify(result.detail),
    result.gradedAt,
    ]],
    ...mistakeWrites,
  ]
}

export async function answerWrites(
  { reads, userId, iso }: WriteContext,
  attemptId: string,
  ref: string,
  answer: AnswerValue | null,
  timeMs: number,
  checked: { at: string; isCorrect: boolean } | null,
): Promise<Write[]> {
  const id = `${attemptId}:${ref}`
  const saved = (await reads.answers(attemptId)).find((candidate) => candidate.ref === ref)
  const time = Math.max(saved?.timeMs ?? 0, Math.min(Math.max(Math.round(timeMs), 0), MAX_TIME_MS))
  const value = answer === null ? null : JSON.stringify(answer)
  const checkedAt = checked?.at ?? null
  const isCorrect = checked === null ? null : checked.isCorrect ? 1 : 0
  const write: Write =
    saved === undefined
      ? [sql.insertExamAttemptAnswer.sql, [id, attemptId, userId, ref, value, time, checkedAt, isCorrect, iso()]]
      : [sql.updateExamAttemptAnswer.sql, [id, value, time, checkedAt, isCorrect, iso()]]
  return [write, [sql.updateExamAttemptActivity.sql, [attemptId, iso()]]]
}

export function movedDeadline(row: AttemptRecordRow | undefined, nextOf: (currentMs: number) => number, stamp: string): { deadlineAt: string | null; writes: Write[] } {
  if (row === undefined || row.status !== 'in_progress' || row.deadline_at === null) return { deadlineAt: null, writes: [] }
  const current = Date.parse(row.deadline_at)
  const next = nextOf(current)
  if (next === current) return { deadlineAt: row.deadline_at, writes: [] }
  const deadlineAt = new Date(next).toISOString()
  return { deadlineAt, writes: [[sql.updateExamAttemptDeadline.sql, [deadlineAt, stamp, row.id]]] }
}
