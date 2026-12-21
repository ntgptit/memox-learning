import { addDays } from 'date-fns/addDays'

import type { Skill } from './exam-model'

export const MISTAKE_SRS_INTERVAL_DAYS: readonly number[] = [1, 3, 7, 14, 30]
export const MISTAKE_MAX_BOX = 5
export const MISTAKE_MASTERED_BOX = 4
export const MISTAKE_MASTERED_STREAK = 3

export interface MistakeVaultEntry {
  id: string
  examId: string
  versionId: string
  questionRef: string
  skill: Skill
  box: number
  wrongCount: number
  streak: number
  nextReviewAt: string
  lastWrongAt: string
  lastReviewedAt: string | null
  masteredAt: string | null
  createdAt: string
  updatedAt: string
}

export type MistakeReviewState = Pick<MistakeVaultEntry, 'box' | 'wrongCount' | 'streak' | 'nextReviewAt' | 'lastWrongAt' | 'lastReviewedAt' | 'masteredAt' | 'updatedAt'>

export interface MistakeVaultSummary {
  total: number
  dueCount: number
  masteredCount: number
  activeCount: number
  bySkill: Record<Skill, { total: number; due: number; mastered: number }>
}

export function clampBox(box: number): number {
  if (!Number.isFinite(box)) return 1
  return Math.min(MISTAKE_MAX_BOX, Math.max(1, Math.trunc(box)))
}

export function intervalDaysOf(box: number): number {
  return MISTAKE_SRS_INTERVAL_DAYS[clampBox(box) - 1] ?? 1
}

export function reviewDueAfter(nowIso: string, days: number): string {
  return addDays(nowIso, days).toISOString()
}

export function nextMistakeState(entry: MistakeReviewState, correct: boolean, nowIso: string): MistakeReviewState {
  if (!correct) {
    return {
      box: 1,
      streak: 0,
      wrongCount: entry.wrongCount + 1,
      masteredAt: null,
      nextReviewAt: reviewDueAfter(nowIso, intervalDaysOf(1)),
      lastWrongAt: nowIso,
      lastReviewedAt: nowIso,
      updatedAt: nowIso,
    }
  }
  const box = Math.min(MISTAKE_MAX_BOX, clampBox(entry.box) + 1)
  const streak = entry.streak + 1
  const mastered = box >= MISTAKE_MASTERED_BOX && streak >= MISTAKE_MASTERED_STREAK
  return {
    box,
    streak,
    wrongCount: entry.wrongCount,
    masteredAt: mastered ? (entry.masteredAt ?? nowIso) : null,
    nextReviewAt: reviewDueAfter(nowIso, intervalDaysOf(box)),
    lastWrongAt: entry.lastWrongAt,
    lastReviewedAt: nowIso,
    updatedAt: nowIso,
  }
}

export function relapseMistakeState(entry: MistakeReviewState, nowIso: string): MistakeReviewState {
  return nextMistakeState(entry, false, nowIso)
}

export function isMistakeMastered(entry: Pick<MistakeVaultEntry, 'masteredAt'>): boolean {
  return entry.masteredAt !== null
}

export function isMistakeDue(entry: Pick<MistakeVaultEntry, 'nextReviewAt' | 'masteredAt'>, nowMs: number): boolean {
  if (isMistakeMastered(entry)) return false
  const at = Date.parse(entry.nextReviewAt)
  return Number.isNaN(at) || at <= nowMs
}

export function summarizeMistakeVault(entries: readonly MistakeVaultEntry[], nowMs: number): MistakeVaultSummary {
  const bySkill: MistakeVaultSummary['bySkill'] = { listening: { total: 0, due: 0, mastered: 0 }, reading: { total: 0, due: 0, mastered: 0 } }
  let dueCount = 0
  let masteredCount = 0
  for (const entry of entries) {
    const skill = bySkill[entry.skill]
    skill.total += 1
    if (isMistakeMastered(entry)) {
      masteredCount += 1
      skill.mastered += 1
    } else if (isMistakeDue(entry, nowMs)) {
      dueCount += 1
      skill.due += 1
    }
  }
  return { total: entries.length, dueCount, masteredCount, activeCount: entries.length - masteredCount, bySkill }
}

export function sortMistakesForReview(entries: readonly MistakeVaultEntry[], nowMs: number): MistakeVaultEntry[] {
  const rank = (entry: MistakeVaultEntry) => (isMistakeMastered(entry) ? 2 : isMistakeDue(entry, nowMs) ? 0 : 1)
  return entries.toSorted(
    (a, b) => rank(a) - rank(b) || a.box - b.box || b.wrongCount - a.wrongCount || Date.parse(a.nextReviewAt) - Date.parse(b.nextReviewAt) || a.questionRef.localeCompare(b.questionRef),
  )
}
