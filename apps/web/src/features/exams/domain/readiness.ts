import { differenceInCalendarDays } from 'date-fns/differenceInCalendarDays'
import { isValid } from 'date-fns/isValid'
import { parse } from 'date-fns/parse'

import type { LevelBand, Skill } from './exam-model'

const MIN_DAILY_MINUTES = 5
const MAX_DAILY_MINUTES = 180
export const DAILY_MINUTE_OPTIONS = [10, 15, 30, 45] as const
export const RECENT_ATTEMPTS = 3
const TOP_LEVERAGES = 2

export interface ExamTarget {
  id: string
  formatId: string
  targetLevel: number
  targetScore: number | null
  examDate: string | null
  dailyMinutes: number
  updatedAt: string
}

export interface ReadinessAttempt {
  totalScore: number
  maxScore: number
  submittedAt: string
}

export interface ReadinessWeakGroup {
  ref: string
  skill: Skill
  instruction: string
  focus: string
  right: number
  total: number
  lostPoints: number
  attempts: number
}

export interface ReadinessLeverage {
  ref: string
  skill: Skill
  instruction: string
  focus: string
  accuracyPercent: number
  averageLostPoints: number
}

export type ExamDay = { kind: 'upcoming'; days: number } | { kind: 'today' } | { kind: 'past' }

export interface ExamReadiness {
  examDay: ExamDay | null
  currentScore: number | null
  targetScore: number | null
  maxScore: number | null
  scoreGap: number | null
  readinessPercent: number
  recommendedDailyMinutes: number
  topLeverages: ReadinessLeverage[]
}

export function targetScoreOf(target: Pick<ExamTarget, 'targetLevel' | 'targetScore'>, levelBands: readonly LevelBand[]): number | null {
  if (target.targetScore !== null) return target.targetScore
  return levelBands.find((candidate) => candidate.level === target.targetLevel)?.minTotal ?? null
}

function calendarDay(key: string): Date | null {
  const day = parse(key, 'yyyy-MM-dd', new Date())
  return isValid(day) ? day : null
}

export function examDayOf(examDate: string | null, todayKey: string): ExamDay | null {
  if (examDate === null) return null
  const exam = calendarDay(examDate.slice(0, 10))
  const today = calendarDay(todayKey)
  if (exam === null || today === null) return null
  const days = differenceInCalendarDays(exam, today)
  if (days > 0) return { kind: 'upcoming', days }
  return days === 0 ? { kind: 'today' } : { kind: 'past' }
}

export function activeExamTarget(targets: readonly ExamTarget[], formatIds: readonly string[]): ExamTarget | null {
  const known = new Set(formatIds)
  return targets.filter((target) => known.has(target.formatId)).toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null
}

function recentScore(attempts: readonly ReadinessAttempt[]): { score: number; max: number } | null {
  const recent = attempts.toSorted((a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt)).slice(0, RECENT_ATTEMPTS)
  if (recent.length === 0) return null
  const score = Math.round(recent.reduce((sum, attempt) => sum + attempt.totalScore, 0) / recent.length)
  const max = Math.max(...recent.map((attempt) => attempt.maxScore))
  return { score, max }
}

export function leveragesOf(weakGroups: readonly ReadinessWeakGroup[], limit = TOP_LEVERAGES): ReadinessLeverage[] {
  return weakGroups
    .filter((group) => group.total > 0 && group.attempts > 0 && group.right < group.total && group.lostPoints > 0)
    .map((group) => ({
      ref: group.ref,
      skill: group.skill,
      instruction: group.instruction,
      focus: group.focus,
      accuracyPercent: Math.round((group.right / group.total) * 100),
      averageLostPoints: group.lostPoints / group.attempts,
    }))
    .toSorted((a, b) => b.averageLostPoints - a.averageLostPoints || a.accuracyPercent - b.accuracyPercent || a.ref.localeCompare(b.ref))
    .slice(0, limit)
}

function clampMinutes(minutes: number): number {
  return Math.min(MAX_DAILY_MINUTES, Math.max(MIN_DAILY_MINUTES, Math.round(minutes)))
}

function urgencyOf(examDay: ExamDay | null): number {
  if (examDay === null || examDay.kind === 'past') return 1
  if (examDay.kind === 'today' || examDay.days <= 7) return 2
  return examDay.days <= 30 ? 1.5 : 1
}

export function recommendDailyMinutes(base: number, scoreGap: number | null, maxScore: number | null, examDay: ExamDay | null): number {
  if (scoreGap === null || scoreGap <= 0 || maxScore === null || maxScore <= 0) return clampMinutes(base)
  const gapShare = scoreGap / maxScore
  const urgency = urgencyOf(examDay)
  return clampMinutes(base * (1 + gapShare) * urgency)
}

export function computeExamReadiness(
  target: ExamTarget,
  recentWholeAttempts: readonly ReadinessAttempt[],
  levelBands: readonly LevelBand[],
  weakGroups: readonly ReadinessWeakGroup[],
  todayKey: string,
): ExamReadiness {
  const examDay = examDayOf(target.examDate, todayKey)
  const goal = targetScoreOf(target, levelBands)
  const recent = recentScore(recentWholeAttempts)
  const currentScore = recent?.score ?? null
  const scoreGap = goal === null || currentScore === null ? null : Math.max(0, goal - currentScore)
  const readinessPercent = goal === null || currentScore === null ? 0 : goal <= 0 ? 100 : Math.min(100, Math.max(0, Math.round((currentScore / goal) * 100)))
  return {
    examDay,
    currentScore,
    targetScore: goal,
    maxScore: recent?.max ?? null,
    scoreGap,
    readinessPercent,
    recommendedDailyMinutes: recommendDailyMinutes(target.dailyMinutes, scoreGap, recent?.max ?? null, examDay),
    topLeverages: leveragesOf(weakGroups),
  }
}
