import type { ExamOverview } from '../data/exam-overview'
import { modesOfKind, type AttemptMode, type Scope, type Skill } from '../domain/exam-model'
import { percent } from '../domain/result-summary'

export interface StartChoice {
  mode: AttemptMode
  skill: Skill | null
  questions: number
  seconds: number
  points: number
}

export function startChoices(overview: ExamOverview): StartChoice[] {
  const { sections, questionCount } = overview.version
  const parts = sections.map((section) => ({ skill: section.skill, questions: section.questionCount, seconds: section.durationSeconds, points: section.maxScore }))
  const practice: StartChoice[] = parts.map((part) => ({ mode: 'practice', ...part }))
  if (!modesOfKind(overview.kind).includes('mock')) return practice
  const whole: StartChoice = { mode: 'mock', skill: null, questions: questionCount, seconds: sections.reduce((sum, section) => sum + section.durationSeconds, 0), points: sections.reduce((sum, section) => sum + section.maxScore, 0) }
  const mockParts: StartChoice[] = sections.length > 1 ? parts.map((part) => ({ mode: 'mock', ...part })) : []
  return [whole, ...mockParts, ...practice]
}

export interface OverviewFigures {
  attempts: number
  closed: number
  accuracy: number | null
  answerRate: number | null
  best: number | null
  average: number | null
  latest: number | null
  maxScore: number | null
  durationMs: number
  lastActivityAt: string | null
}

export function overviewFigures(overview: ExamOverview, scope: Scope): OverviewFigures {
  const { stats } = overview
  const figures = overview.scopes.find((candidate) => candidate.scope === scope)
  const hasScores = figures !== undefined && figures.closed > 0
  const hasRates = stats.closed > 0 && stats.questions > 0
  return {
    attempts: stats.attempts,
    closed: stats.closed,
    accuracy: hasRates ? percent(stats.correct, stats.questions) : null,
    answerRate: hasRates ? percent(stats.answered, stats.questions) : null,
    best: hasScores ? figures.best : null,
    average: hasScores ? Math.round(figures.average) : null,
    latest: hasScores ? (figures.trend.at(-1)?.totalScore ?? null) : null,
    maxScore: hasScores ? (figures.trend.at(-1)?.maxScore ?? null) : null,
    durationMs: stats.durationMs,
    lastActivityAt: stats.lastActivityAt,
  }
}
