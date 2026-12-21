import type { AnswerValue, AttemptMode, AttemptStatus, QuestionType, Skill } from './exam-model'

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json }
export type JsonObject = { [key: string]: Json }

export interface VersionRow {
  id: string
  examId: string
  version: number
  scaleId: string
  totalQuestions: number
  publishedAt: string
  unpublishedAt: string | null
  exam: { code: string; title: string; audio_mode?: string | null; kind?: string | null }
  format: { code: string; delivery: string; name: string }
  sections: JsonObject[]
  blueprintVersion: number | null
}

export interface VersionContent {
  snapshot: JsonObject
  keys: Record<string, { correct?: Json; explanation?: string; points?: number; type?: string }>
  transcripts: Record<string, string>
}

export interface IndexRow {
  ref: string
  number: number
  skill: Skill
  groupRef: string
  type: QuestionType
  points: number
}

export interface FormatRow {
  id: string
  code: string
  delivery: string
  name: string
}

export interface AttemptRow {
  id: string
  versionId: string
  mode: AttemptMode
  skill: Skill | null
  status: AttemptStatus
  startedAt: string
  deadlineAt: string | null
  submittedAt: string | null
  lastActivityAt: string
  receivedAt?: string | null
  lastQuestionRef?: string | null
  audioPositions?: Record<string, number>
  settings?: string | null
  activeMs?: number
}

export interface ResultRow {
  attemptId: string
  totalScore: number
  maxScore: number
  correctCount: number
  answeredCount: number
  questionCount: number
  level: number | null
  durationMs: number
  sectionScores: JsonObject[]
  detail: JsonObject[]
  gradedAt: string
}

export interface AnswerRow {
  ref: string
  answer: AnswerValue | null
  timeMs: number
  checkedAt: string | null
  isCorrect: boolean | null
  savedAt: string
}

export interface MarkRow {
  versionId: string
  ref: string
  bookmarked: boolean
  note: string
  updatedAt: string
}

export const arrayOf = (value: Json | undefined): Json[] => (Array.isArray(value) ? value : [])
export const objectOf = (value: Json | undefined): JsonObject => (value !== null && typeof value === 'object' && !Array.isArray(value) ? value : {})

export function scopeSections(snapshot: JsonObject, skill: Skill | null): Json[] {
  return arrayOf(snapshot.sections).filter((section) => skill === null || objectOf(section).skill === skill)
}

export function scopeGroups(snapshot: JsonObject, skill: Skill | null): Json[] {
  const firstSection = arrayOf(snapshot.sections)[0]
  const firstNumber = Number(objectOf(firstSection).first_number ?? 1)
  let number = Number.isFinite(firstNumber) && firstNumber > 0 ? firstNumber - 1 : 0
  const numbered = arrayOf(snapshot.groups).map((group) => {
    const { position: _position, questions, ...rest } = objectOf(group)
    const withNumbers = arrayOf(questions).map((question) => ({ ...objectOf(question), number: (number += 1) }))
    return { ...rest, questions: withNumbers } as JsonObject
  })
  return numbered.filter((group) => skill === null || group.skill === skill)
}
