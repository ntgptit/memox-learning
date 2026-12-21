import type { AnswerValue, AttemptMode, LevelBand, QuestionType, Skill } from './exam-model'

export interface GradingQuestion {
  ref: string
  number: number
  skill: Skill
  type: QuestionType
  points: number
  correct: unknown
}

export interface GradingAnswer {
  answer: AnswerValue | null
  timeMs: number
}

export type ScoringBand = LevelBand

export interface GradedQuestion {
  ref: string
  number: number
  skill: Skill
  answer: AnswerValue | null
  answered: boolean
  correct: boolean
  points: number
  awarded: number
  timeMs: number
}

export interface SectionScore {
  skill: Skill
  score: number
  maxScore: number
  correct: number
  total: number
  answered: number
  timeMs: number
}

export interface GradedResult {
  totalScore: number
  maxScore: number
  correctCount: number
  answeredCount: number
  questionCount: number
  level: number | null
  durationMs: number
  sections: SectionScore[]
  detail: GradedQuestion[]
}

export interface AttemptToGrade {
  mode: AttemptMode
  skill: Skill | null
  startedAtMs: number
  closedAtMs: number
}

const SPACES_AT_ENDS = /^ +| +$/g
const WHITESPACE_RUNS = /\s+/g

export function normalizeExamText(text: string): string {
  return text.normalize('NFC').replace(SPACES_AT_ENDS, '').replace(WHITESPACE_RUNS, ' ').toLowerCase()
}

function acceptedText(accepted: unknown): string {
  if (typeof accepted === 'string') return accepted
  if (accepted === null) return ''
  return JSON.stringify(accepted)
}

export function isAnswerCorrect(type: QuestionType, correct: unknown, answer: AnswerValue | null): boolean {
  if (answer === null || correct === null || correct === undefined) return false
  if (type === 'mcq') return typeof answer === 'number' && typeof correct === 'number' && answer === correct
  if (typeof answer !== 'string' || !Array.isArray(correct)) return false
  const typed = normalizeExamText(answer)
  return correct.some((accepted) => normalizeExamText(acceptedText(accepted)) === typed)
}

export function reachedLevel(level: number | null): number | null {
  return level !== null && level > 0 ? level : null
}

export function levelFor(total: number, bands: readonly ScoringBand[]): number | null {
  let level: number | null = null
  for (const band of bands) {
    if (band.minTotal <= total && (level === null || band.level > level)) level = band.level
  }
  return level
}

function gradeQuestion(question: GradingQuestion, saved: GradingAnswer | undefined): GradedQuestion {
  const answer = saved?.answer ?? null
  const correct = isAnswerCorrect(question.type, question.correct, answer)
  return {
    ref: question.ref,
    number: question.number,
    skill: question.skill,
    answer,
    answered: answer !== null,
    correct,
    points: question.points,
    awarded: correct ? question.points : 0,
    timeMs: saved?.timeMs ?? 0,
  }
}

function sectionsOf(detail: readonly GradedQuestion[]): SectionScore[] {
  const bySkill = new Map<Skill, SectionScore>()
  for (const question of detail) {
    const section = bySkill.get(question.skill) ?? { skill: question.skill, score: 0, maxScore: 0, correct: 0, total: 0, answered: 0, timeMs: 0 }
    section.score += question.awarded
    section.maxScore += question.points
    section.correct += question.correct ? 1 : 0
    section.total += 1
    section.answered += question.answered ? 1 : 0
    section.timeMs += question.timeMs
    bySkill.set(question.skill, section)
  }
  return [...bySkill.values()]
}

export function gradeAttempt(
  attempt: AttemptToGrade,
  questions: readonly GradingQuestion[],
  answers: ReadonlyMap<string, GradingAnswer>,
  bands: readonly ScoringBand[],
): GradedResult {
  const detail = questions
    .filter((question) => attempt.skill === null || question.skill === attempt.skill)
    .toSorted((a, b) => a.number - b.number)
    .map((question) => gradeQuestion(question, answers.get(question.ref)))
  const totalScore = detail.reduce((sum, question) => sum + question.awarded, 0)
  const timeOnQuestions = detail.reduce((sum, question) => sum + question.timeMs, 0)
  return {
    totalScore,
    maxScore: detail.reduce((sum, question) => sum + question.points, 0),
    correctCount: detail.filter((question) => question.correct).length,
    answeredCount: detail.filter((question) => question.answered).length,
    questionCount: detail.length,
    level: attempt.mode === 'mock' && attempt.skill === null ? levelFor(totalScore, bands) : null,
    durationMs: attempt.mode === 'mock' ? Math.max(0, attempt.closedAtMs - attempt.startedAtMs) : timeOnQuestions,
    sections: sectionsOf(detail),
    detail,
  }
}
