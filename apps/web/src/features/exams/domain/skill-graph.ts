import type { ResultQuestion, Skill } from './exam-model'
import type { MistakeVaultEntry } from './mistake-srs'
import type { PacingPoint } from './result-summary'

export type SkillAxisId = 'listening' | 'reading' | 'accuracy' | 'pacing' | 'mastery'

export const SKILL_AXES: readonly SkillAxisId[] = ['listening', 'reading', 'accuracy', 'pacing', 'mastery']

export const SKILL_GRAPH_RECENT_ATTEMPTS = 5
export const SKILL_RADAR_RINGS = [0.25, 0.5, 0.75, 1] as const

export interface SkillGraphAttempt {
  submittedAt: string
  questions: readonly Pick<ResultQuestion, 'skill' | 'answered' | 'correct'>[]
}

export interface SkillAxis {
  id: SkillAxisId
  value: number
  hasData: boolean
  sampleSize: number
}

export interface ExamSkillGraph {
  axes: SkillAxis[]
  overall: number
  strongest: SkillAxisId | null
  weakest: SkillAxisId | null
}

const PACING_WEIGHT: Record<PacingPoint['quadrant'], number> = { fast_right: 1, slow_right: 0.6, wrong: 0.5, rushed_wrong: 0.2, time_trap: 0, unanswered: 0 }

function axis(id: SkillAxisId, ratio: number | null, sampleSize: number): SkillAxis {
  if (ratio === null || sampleSize === 0) return { id, value: 0, hasData: false, sampleSize: 0 }
  return { id, value: Math.round(Math.min(1, Math.max(0, ratio)) * 100), hasData: true, sampleSize }
}

function recentAttempts(history: readonly SkillGraphAttempt[]): SkillGraphAttempt[] {
  return history.toSorted((a, b) => b.submittedAt.localeCompare(a.submittedAt)).slice(0, SKILL_GRAPH_RECENT_ATTEMPTS)
}

function weightedShare(attempts: readonly SkillGraphAttempt[], pick: (question: SkillGraphAttempt['questions'][number]) => boolean, hit: (question: SkillGraphAttempt['questions'][number]) => boolean): { ratio: number | null; size: number } {
  let weighted = 0
  let total = 0
  let size = 0
  attempts.forEach((attempt, index) => {
    const weight = SKILL_GRAPH_RECENT_ATTEMPTS - index
    for (const question of attempt.questions) {
      if (!pick(question)) continue
      size += 1
      total += weight
      if (hit(question)) weighted += weight
    }
  })
  return { ratio: total === 0 ? null : weighted / total, size }
}

function skillAxis(attempts: readonly SkillGraphAttempt[], skill: Skill): SkillAxis {
  const { ratio, size } = weightedShare(attempts, (question) => question.skill === skill, (question) => question.answered && question.correct)
  return axis(skill, ratio, size)
}

function pacingAxis(points: readonly PacingPoint[]): SkillAxis {
  if (points.length === 0) return axis('pacing', null, 0)
  return axis('pacing', points.reduce((sum, point) => sum + PACING_WEIGHT[point.quadrant], 0) / points.length, points.length)
}

function masteryAxis(mistakes: readonly MistakeVaultEntry[]): SkillAxis {
  if (mistakes.length === 0) return axis('mastery', null, 0)
  const progress = mistakes.reduce((sum, entry) => sum + (entry.masteredAt !== null ? 1 : (entry.box - 1) / 4), 0)
  return axis('mastery', progress / mistakes.length, mistakes.length)
}

export function buildExamSkillGraph(history: readonly SkillGraphAttempt[], mistakes: readonly MistakeVaultEntry[], pacingPoints: readonly PacingPoint[]): ExamSkillGraph {
  const attempts = recentAttempts(history)
  const accuracy = weightedShare(attempts, (question) => question.answered, (question) => question.correct)
  const axes = [skillAxis(attempts, 'listening'), skillAxis(attempts, 'reading'), axis('accuracy', accuracy.ratio, accuracy.size), pacingAxis(pacingPoints), masteryAxis(mistakes)]
  const known = axes.filter((entry) => entry.hasData)
  const ranked = known.toSorted((a, b) => b.value - a.value || SKILL_AXES.indexOf(a.id) - SKILL_AXES.indexOf(b.id))
  const strongest = ranked[0] ?? null
  const weakest = ranked.length < 2 ? null : (known.toSorted((a, b) => a.value - b.value || SKILL_AXES.indexOf(a.id) - SKILL_AXES.indexOf(b.id))[0] ?? null)
  return {
    axes,
    overall: known.length === 0 ? 0 : Math.round(known.reduce((sum, entry) => sum + entry.value, 0) / known.length),
    strongest: strongest?.id ?? null,
    weakest: weakest === null || weakest.value === strongest?.value ? null : weakest.id,
  }
}
