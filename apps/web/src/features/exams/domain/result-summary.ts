import type { ExamGroup, LevelBand, ResultQuestion, Skill } from './exam-model'

export type QuestionOutcome = 'correct' | 'wrong' | 'unanswered'
export type OutcomeFilter = QuestionOutcome | 'all'

export const OUTCOME_FILTERS: readonly OutcomeFilter[] = ['all', 'wrong', 'unanswered', 'correct']

export type ReviewFilter = OutcomeFilter | 'bookmarked'
export const REVIEW_FILTERS: readonly ReviewFilter[] = [...OUTCOME_FILTERS, 'bookmarked']

export function outcomeOf(question: Pick<ResultQuestion, 'answered' | 'correct'>): QuestionOutcome {
  if (!question.answered) return 'unanswered'
  return question.correct ? 'correct' : 'wrong'
}

export function countOutcomes(questions: readonly ResultQuestion[]): Record<OutcomeFilter, number> {
  const counts: Record<OutcomeFilter, number> = { all: questions.length, correct: 0, wrong: 0, unanswered: 0 }
  for (const question of questions) counts[outcomeOf(question)] += 1
  return counts
}

export function filterByOutcome<T extends Pick<ResultQuestion, 'answered' | 'correct'>>(questions: readonly T[], filter: OutcomeFilter): T[] {
  return filter === 'all' ? [...questions] : questions.filter((question) => outcomeOf(question) === filter)
}

export function longestQuestion(questions: readonly ResultQuestion[]): ResultQuestion | null {
  let longest: ResultQuestion | null = null
  for (const question of questions) {
    if (question.timeMs > 0 && (longest === null || question.timeMs > longest.timeMs)) longest = question
  }
  return longest
}

export function percent(part: number, whole: number): number {
  return whole <= 0 ? 0 : Math.round((part / whole) * 100)
}

export interface ProgressPoint {
  attemptId: string
  examTitle: string
  submittedAt: string
  totalScore: number
  maxScore: number
  level: number | null
  blueprintVersion: number
  scaleVersion: number
}

export interface ProgressSummary {
  latest: ProgressPoint
  best: ProgressPoint
  change: number | null
  otherScale: ReadonlySet<string>
}

export function summarizeProgress(points: readonly ProgressPoint[]): ProgressSummary | null {
  const latest = points.at(-1)
  if (latest === undefined) return null
  let best = latest
  for (const point of points) if (point.totalScore > best.totalScore) best = point
  const previous = points.at(-2)
  const otherScale = new Set(points.filter((point) => point.blueprintVersion !== latest.blueprintVersion || point.scaleVersion !== latest.scaleVersion).map((point) => point.attemptId))
  return { latest, best, change: previous === undefined ? null : latest.totalScore - previous.totalScore, otherScale }
}

export interface GroupStanding {
  ref: string
  skill: Skill
  instruction: string
  first: number
  last: number
  right: number
  total: number
}

const LEADING_RANGE = /^[\s※]*\[[^\]]*\]\s*/u

export function weakestGroups(groups: readonly ExamGroup[], questions: readonly ResultQuestion[], limit: number): GroupStanding[] {
  const graded = new Map(questions.map((question) => [question.ref, question]))
  const standings: GroupStanding[] = []
  for (const group of groups) {
    const own = group.questions.flatMap((question) => graded.get(question.ref) ?? [])
    if (own.length === 0) continue
    const numbers = own.map((question) => question.number)
    standings.push({
      ref: group.ref,
      skill: group.skill,
      instruction: group.instruction.replace(LEADING_RANGE, '').trim(),
      first: Math.min(...numbers),
      last: Math.max(...numbers),
      right: own.filter((question) => question.correct).length,
      total: own.length,
    })
  }
  return standings
    .filter((standing) => standing.right < standing.total)
    .toSorted((a, b) => a.right / a.total - b.right / b.total || b.total - a.total || a.first - b.first)
    .slice(0, limit)
}

export interface LevelMark {
  level: number
  minTotal: number
  reached: boolean
  short: number
  at: number
}

export interface LevelRuler {
  top: number
  fill: number
  marks: LevelMark[]
}

export function levelRuler(bands: readonly LevelBand[], totalScore: number, maxScore: number): LevelRuler | null {
  const levels = bands.filter((band) => band.level > 0).toSorted((a, b) => a.minTotal - b.minTotal || a.level - b.level)
  const highest = levels.at(-1)
  if (highest === undefined) return null
  const top = Math.max(maxScore, highest.minTotal)
  if (top <= 0) return null
  const share = (value: number) => Math.min(1, Math.max(0, value / top))
  return {
    top,
    fill: share(totalScore),
    marks: levels.map((band) => ({ level: band.level, minTotal: band.minTotal, reached: totalScore >= band.minTotal, short: Math.max(0, band.minTotal - totalScore), at: share(band.minTotal) })),
  }
}

export type PacingQuadrant = 'fast_right' | 'slow_right' | 'wrong' | 'rushed_wrong' | 'time_trap' | 'unanswered'

export const PACING_QUADRANTS: readonly PacingQuadrant[] = ['fast_right', 'slow_right', 'wrong', 'rushed_wrong', 'time_trap', 'unanswered']

export const PACING_SLOW_RATIO = 1.25
export const PACING_RUSHED_RATIO = 0.4

export interface PacingPoint {
  ref: string
  number: number
  skill: Skill
  timeMs: number
  ratio: number | null
  quadrant: PacingQuadrant
}

export interface TimePacing {
  targetMs: number
  averageMs: number
  counts: Record<PacingQuadrant, number>
  points: PacingPoint[]
  topTimeTraps: PacingPoint[]
}

type PacedQuestion = Pick<ResultQuestion, 'ref' | 'number' | 'skill' | 'answered' | 'correct' | 'timeMs'>

function median(values: readonly number[]): number {
  const sorted = values.toSorted((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  if (sorted.length === 0) return 0
  return sorted.length % 2 === 1 ? (sorted[middle] ?? 0) : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2
}

export function pacingQuadrant(question: Pick<PacedQuestion, 'answered' | 'correct' | 'timeMs'>, targetMs: number): PacingQuadrant {
  if (!question.answered) return 'unanswered'
  if (question.correct) return targetMs > 0 && question.timeMs > targetMs * PACING_SLOW_RATIO ? 'slow_right' : 'fast_right'
  if (targetMs <= 0) return 'wrong'
  if (question.timeMs > targetMs * PACING_SLOW_RATIO) return 'time_trap'
  if (question.timeMs < targetMs * PACING_RUSHED_RATIO) return 'rushed_wrong'
  return 'wrong'
}

export type SectionBudgets = Readonly<Partial<Record<Skill, number>>>

function pacingTargets(questions: readonly PacedQuestion[], budgets: SectionBudgets | null, fallbackMs: number): Map<Skill, number> {
  const targets = new Map<Skill, number>()
  for (const skill of new Set(questions.map((question) => question.skill))) {
    const seconds = budgets?.[skill]
    const count = questions.filter((question) => question.skill === skill).length
    targets.set(skill, typeof seconds === 'number' && Number.isFinite(seconds) && seconds >= 0 ? Math.round((seconds * 1000) / count) : fallbackMs)
  }
  return targets
}

export function analyzeTimePacing(questions: readonly PacedQuestion[], budgets: SectionBudgets | null): TimePacing {
  const timed = questions.filter((question) => question.timeMs > 0).map((question) => question.timeMs)
  const targets = pacingTargets(questions, budgets, Math.round(median(timed)))
  const targetOf = (question: PacedQuestion) => targets.get(question.skill) ?? 0
  const targetMs = questions.length === 0 ? 0 : Math.round(questions.reduce((sum, question) => sum + targetOf(question), 0) / questions.length)
  const averageMs = timed.length === 0 ? 0 : Math.round(timed.reduce((sum, value) => sum + value, 0) / timed.length)
  const counts = Object.fromEntries(PACING_QUADRANTS.map((quadrant) => [quadrant, 0])) as Record<PacingQuadrant, number>
  const points = questions.map((question) => {
    const target = targetOf(question)
    const quadrant = pacingQuadrant(question, target)
    counts[quadrant] += 1
    return { ref: question.ref, number: question.number, skill: question.skill, timeMs: question.timeMs, ratio: target > 0 ? question.timeMs / target : null, quadrant }
  })
  const topTimeTraps = points
    .filter((point) => point.quadrant === 'time_trap')
    .toSorted((a, b) => b.timeMs - a.timeMs || a.number - b.number)
    .slice(0, 3)
  return { targetMs, averageMs, counts, points, topTimeTraps }
}
