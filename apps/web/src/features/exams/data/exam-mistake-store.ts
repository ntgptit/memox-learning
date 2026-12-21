import type { SqlDatabase } from '@/shared/lib/sql-database'

import type { Skill } from '../domain/exam-model'
import { intervalDaysOf, nextMistakeState, reviewDueAfter, relapseMistakeState, type MistakeReviewState, type MistakeVaultEntry } from '../domain/mistake-srs'
import type { ExamTarget } from '../domain/readiness'
import { ExamRuleError, type Write } from './exam-local-rows'
import * as sql from './statements'

export const MISTAKE_VAULT_TABLES = ['exam_mistake_vault'] as const
export const EXAM_TARGET_TABLES = ['exam_targets'] as const

export interface MistakeItem {
  questionRef: string
  skill: Skill
}

export interface ExamTargetInput {
  formatId: string
  targetLevel: number
  targetScore?: number | null
  examDate?: string | null
  dailyMinutes?: number
}

interface MistakeVaultRecord {
  id: string
  exam_id: string
  version_id: string
  question_ref: string
  skill: Skill
  box: number
  wrong_count: number
  streak: number
  next_review_at: string
  last_wrong_at: string
  last_reviewed_at: string | null
  mastered_at: string | null
  created_at: string
  updated_at: string
}

interface ExamTargetRecord {
  id: string
  format_id: string
  target_level: number
  target_score: number | null
  exam_date: string | null
  daily_minutes: number
  updated_at: string
}

const DEFAULT_DAILY_MINUTES = 15

const toEntry = (row: MistakeVaultRecord): MistakeVaultEntry => ({
  id: row.id,
  examId: row.exam_id,
  versionId: row.version_id,
  questionRef: row.question_ref,
  skill: row.skill,
  box: Number(row.box),
  wrongCount: Number(row.wrong_count),
  streak: Number(row.streak),
  nextReviewAt: row.next_review_at,
  lastWrongAt: row.last_wrong_at,
  lastReviewedAt: row.last_reviewed_at,
  masteredAt: row.mastered_at,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})

const toTarget = (row: ExamTargetRecord): ExamTarget => ({
  id: row.id,
  formatId: row.format_id,
  targetLevel: Number(row.target_level),
  targetScore: row.target_score === null ? null : Number(row.target_score),
  examDate: row.exam_date,
  dailyMinutes: Number(row.daily_minutes),
  updatedAt: row.updated_at,
})

function reviewWrite(userId: string, entryId: string, state: MistakeReviewState): Write {
  return [
    sql.updateExamMistakeReview.sql,
    [entryId, userId, state.box, state.wrongCount, state.streak, state.nextReviewAt, state.lastWrongAt, state.lastReviewedAt, state.masteredAt, state.updatedAt],
  ]
}

async function applyWrites(db: SqlDatabase, writes: readonly Write[]): Promise<void> {
  if (writes.length === 0) return
  await db.writeTransaction(async (transaction) => {
    for (const [statement, parameters] of writes) await transaction.execute(statement, parameters)
  })
}

export async function listMistakeVault(db: SqlDatabase, userId: string): Promise<MistakeVaultEntry[]> {
  return (await db.getAll<MistakeVaultRecord>(sql.selectExamMistakeVault.sql, [userId])).map(toEntry)
}

export function planMistakeWrites(
  existing: readonly MistakeVaultEntry[],
  userId: string,
  examId: string,
  versionId: string,
  items: readonly MistakeItem[],
  nowIso: string,
  createId: () => string = () => crypto.randomUUID(),
): Write[] {
  const kept = new Map(existing.filter((entry) => entry.versionId === versionId).map((entry) => [entry.questionRef, entry]))
  const seen = new Set<string>()
  const writes: Write[] = []
  const firstReview = reviewDueAfter(nowIso, intervalDaysOf(1))
  for (const item of items) {
    if (seen.has(item.questionRef)) continue
    seen.add(item.questionRef)
    const entry = kept.get(item.questionRef)
    if (entry === undefined) writes.push([sql.insertExamMistakeVault.sql, [createId(), userId, examId, versionId, item.questionRef, item.skill, firstReview, nowIso]])
    else writes.push(reviewWrite(userId, entry.id, relapseMistakeState(entry, nowIso)))
  }
  return writes
}

export async function recordAttemptMistakes(
  db: SqlDatabase,
  userId: string,
  examId: string,
  versionId: string,
  items: readonly MistakeItem[],
  nowIso: string,
): Promise<number> {
  const writes = planMistakeWrites(await listMistakeVault(db, userId), userId, examId, versionId, items, nowIso)
  await applyWrites(db, writes)
  return writes.length
}

export async function reviewMistakeEntry(db: SqlDatabase, userId: string, entryId: string, correct: boolean, nowIso: string): Promise<MistakeVaultEntry> {
  const entry = (await listMistakeVault(db, userId)).find((candidate) => candidate.id === entryId)
  if (entry === undefined) throw new ExamRuleError('unknown mistake entry', '22023')
  const next = nextMistakeState(entry, correct, nowIso)
  await applyWrites(db, [reviewWrite(userId, entryId, next)])
  return { ...entry, ...next }
}

export async function removeMistakeEntry(db: SqlDatabase, userId: string, entryId: string): Promise<void> {
  await applyWrites(db, [[sql.deleteExamMistakeVault.sql, [entryId, userId]]])
}

export async function listExamTargets(db: SqlDatabase, userId: string): Promise<ExamTarget[]> {
  return (await db.getAll<ExamTargetRecord>(sql.selectExamTargets.sql, [userId])).map(toTarget)
}

function validTarget(input: ExamTargetInput): { level: number; score: number | null; examDate: string | null; minutes: number } {
  const level = Math.trunc(input.targetLevel)
  const score = input.targetScore ?? null
  const minutes = Math.trunc(input.dailyMinutes ?? DEFAULT_DAILY_MINUTES)
  const examDate = input.examDate ?? null
  if (input.formatId === '' || !Number.isFinite(level) || level < 1 || level > 20) throw new ExamRuleError('the target level is 1 to 20', '22023')
  if (score !== null && (!Number.isFinite(score) || score < 0 || score > 10_000)) throw new ExamRuleError('the target score is between 0 and 10000', '22023')
  if (!Number.isFinite(minutes) || minutes < 5 || minutes > 180) throw new ExamRuleError('the daily minutes are 5 to 180', '22023')
  if (examDate !== null && !/^\d{4}-\d{2}-\d{2}$/.test(examDate)) throw new ExamRuleError('the exam date is a calendar date', '22023')
  return { level, score: score === null ? null : Math.trunc(score), examDate, minutes }
}

export async function saveExamTarget(db: SqlDatabase, userId: string, input: ExamTargetInput, nowIso: string = new Date().toISOString()): Promise<ExamTarget> {
  const valid = validTarget(input)
  const existing = (await listExamTargets(db, userId)).find((target) => target.formatId === input.formatId)
  const id = existing?.id ?? crypto.randomUUID()
  const write: Write =
    existing === undefined
      ? [sql.insertExamTarget.sql, [id, userId, input.formatId, valid.level, valid.score, valid.examDate, valid.minutes, nowIso]]
      : [sql.updateExamTarget.sql, [id, userId, valid.level, valid.score, valid.examDate, valid.minutes, nowIso]]
  await applyWrites(db, [write])
  return { id, formatId: input.formatId, targetLevel: valid.level, targetScore: valid.score, examDate: valid.examDate, dailyMinutes: valid.minutes, updatedAt: nowIso }
}

export async function deleteExamTarget(db: SqlDatabase, userId: string, targetId: string): Promise<void> {
  await applyWrites(db, [[sql.deleteExamTarget.sql, [targetId, userId]]])
}
