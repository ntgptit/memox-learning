import type { ExamKind } from '@/shared/lib/exam-kind'
import type { AttemptSettings } from './attempt-settings'

export { examKindOf, type ExamKind } from '@/shared/lib/exam-kind'
export type Skill = 'listening' | 'reading'
export type AttemptMode = 'practice' | 'mock'
export type AttemptStatus = 'in_progress' | 'submitted' | 'expired'
export type Scope = Skill | 'full'
export type QuestionType = 'mcq' | 'fill'
export type GroupKind = 'passage' | 'audio' | 'none'

export const SCOPES: readonly Scope[] = ['full', 'listening', 'reading']
export const MAX_FILL_ANSWER_LENGTH = 200

export function capFillAnswer<T extends string | number | null>(answer: T): T {
  return (typeof answer === 'string' && answer.length > MAX_FILL_ANSWER_LENGTH ? answer.slice(0, MAX_FILL_ANSWER_LENGTH) : answer) as T
}

export function modeOfKind(kind: ExamKind): AttemptMode {
  if (kind === 'practice') return 'practice'
  return 'mock'
}

export function modesOfKind(kind: ExamKind): readonly AttemptMode[] {
  return kind === 'practice' ? ['practice'] : ['mock', 'practice']
}

export function scopeOf(attempt: { skill: Skill | null }): Scope {
  return attempt.skill ?? 'full'
}

export interface MediaRef {
  id: string
  kind: string
}

export interface ExamOption {
  position: number
  body: string
  media: MediaRef | null
}

export type OptionColumns = 1 | 2 | 4

export interface ExamExample {
  stem: string
  options: readonly string[]
  answer: number | null
}

export interface ExamGroupFormat {
  code: string
  optionStyle: 'text' | 'image'
  promptMode: 'shown' | 'hidden'
  optionKind: 'text' | 'image' | 'image_text'
}

export interface ExamQuestion {
  ref: string
  number: number
  type: QuestionType
  prompt: string
  points: number
  media: MediaRef | null
  options: readonly ExamOption[]
  stemBoxes: readonly string[]
  optionColumns: OptionColumns
}

export interface ExamGroup {
  ref: string
  skill: Skill
  kind: GroupKind
  body: string
  media: MediaRef | null
  audioStartMs: number | null
  instruction: string
  example: ExamExample | null
  format: ExamGroupFormat | null
  showTogether?: boolean
  questions: readonly ExamQuestion[]
}

export function hasSharedPassage(group: ExamGroup): boolean {
  return group.body !== '' && group.kind !== 'audio'
}

export function hasSharedPicture(group: ExamGroup): boolean {
  return group.media !== null && group.media.kind !== 'audio'
}

export function hasSharedContext(group: ExamGroup, mediaUrls?: Readonly<Record<string, string>>): boolean {
  if (hasSharedPassage(group)) return true
  if (!hasSharedPicture(group) || group.media === null) return false
  return mediaUrls === undefined || mediaUrls[group.media.id] !== undefined
}

export function audioStartSeconds(group: ExamGroup): number | undefined {
  return group.audioStartMs === null ? undefined : group.audioStartMs / 1000
}

export function stepAudio(step: QuestionStep): { media: MediaRef; startSeconds: number | undefined } | null {
  if (step.question.media !== null && step.question.media.kind === 'audio') return { media: step.question.media, startSeconds: undefined }
  if (step.group.media !== null && step.group.media.kind === 'audio') return { media: step.group.media, startSeconds: audioStartSeconds(step.group) }
  return null
}

export function recordingStartSeconds(steps: readonly QuestionStep[], mediaId: string): number {
  const starts = steps.flatMap((step) => {
    const audio = stepAudio(step)
    return audio?.media.id === mediaId ? [audio.startSeconds ?? 0] : []
  })
  return starts.length === 0 ? 0 : Math.min(...starts)
}

export interface ExamSection {
  skill: Skill
  questionCount: number
  durationSeconds: number
  maxScore: number
}

export interface ExamFeatures {
  explanations: boolean
  transcripts: boolean
  vocabularyDeckId: string | null
}

export type AnswerValue = number | string
export type RightAnswer = number | readonly string[]

export interface Revealed {
  rightAnswer: RightAnswer
  explanation: string
  transcript: string
}

export interface SavedAnswer {
  ref: string
  answer: AnswerValue | null
  timeMs: number
  checked: boolean
  isCorrect: boolean | null
  revealed: Revealed | null
}

export interface Mark {
  ref: string
  bookmarked: boolean
  note: string
}

export interface AttemptInfo {
  id: string
  examId: string
  versionId: string
  mode: AttemptMode
  skill: Skill | null
  status: AttemptStatus
  startedAt: string
  deadlineAt: string | null
  submittedAt: string | null
  trial: boolean
  lastQuestionRef?: string | null
  audioPositions?: Readonly<Record<string, number>>
  settings?: AttemptSettings | null
  activeMs?: number
  timeLimitMs?: number | null
}

export type AudioMode = 'single' | 'per_group' | 'per_question'

export interface ExamName {
  code: string
  title: string
}

export interface AttemptPayload {
  attempt: AttemptInfo
  serverNow: string
  exam: ExamName
  formatName: string | null
  sections: readonly ExamSection[]
  groups: readonly ExamGroup[]
  answers: readonly SavedAnswer[]
  marks: readonly Mark[]
  resumed?: boolean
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

export interface LevelBand {
  level: number
  minTotal: number
}

export interface ResultQuestion {
  ref: string
  number: number
  skill: Skill
  answer: AnswerValue | null
  answered: boolean
  correct: boolean
  points: number
  awarded: number
  timeMs: number
  rightAnswer: RightAnswer
  explanation: string
}

export interface AttemptResult {
  attempt: AttemptInfo
  exam: ExamName
  version: number
  isCurrentVersion: boolean
  blueprintVersion: number
  scaleVersion: number
  totalScore: number
  maxScore: number
  correctCount: number
  answeredCount: number
  questionCount: number
  level: number | null
  levelBands: readonly LevelBand[]
  durationMs: number
  sectionBudgets: Readonly<Partial<Record<Skill, number>>>
  sections: readonly SectionScore[]
  questions: readonly ResultQuestion[]
  transcripts: Readonly<Record<string, string>>
  groups: readonly ExamGroup[]
  marks: readonly Mark[]
}

export interface QuestionStep {
  question: ExamQuestion
  group: ExamGroup
}

export function questionSteps(groups: readonly ExamGroup[]): QuestionStep[] {
  return groups.flatMap((group) => group.questions.map((question) => ({ question, group })))
}

export function visibleStepIndices(steps: readonly QuestionStep[], index: number): number[] {
  const current = steps[index]
  if (current === undefined) return []
  if (current.group.showTogether !== true) return [index]
  const indices: number[] = []
  for (let i = 0; i < steps.length; i += 1) {
    if (steps[i]?.group.ref === current.group.ref) indices.push(i)
  }
  return indices.length > 0 ? indices : [index]
}

export function adjacentStepIndex(steps: readonly QuestionStep[], index: number, direction: -1 | 1): number | null {
  const visible = visibleStepIndices(steps, index)
  if (visible.length === 0) return null
  if (direction === 1) {
    const next = (visible[visible.length - 1] ?? index) + 1
    return next < steps.length ? next : null
  }
  const prevEnd = (visible[0] ?? index) - 1
  if (prevEnd < 0) return null
  const prevVisible = visibleStepIndices(steps, prevEnd)
  return prevVisible[0] ?? prevEnd
}

export function autoAdvanceIndex(steps: readonly QuestionStep[], answered: number, isAnswered: (index: number) => boolean, wasAnswered: boolean): number | null {
  const visible = visibleStepIndices(steps, answered)
  const waiting = visible.filter((index) => index !== answered && !isAnswered(index))
  const inGroup = waiting.find((index) => index > answered) ?? waiting[0]
  if (inGroup !== undefined) return inGroup
  const last = visible[visible.length - 1]
  if (wasAnswered && answered !== last) return null
  return adjacentStepIndex(steps, answered, 1)
}

export function mediaIds(groups: readonly ExamGroup[]): string[] {
  const ids = new Set<string>()
  for (const group of groups) {
    if (group.media !== null) ids.add(group.media.id)
    for (const question of group.questions) {
      if (question.media !== null) ids.add(question.media.id)
      for (const option of question.options) if (option.media !== null) ids.add(option.media.id)
    }
  }
  return [...ids]
}

export function hasAnswer(answer: AnswerValue | null | undefined): answer is AnswerValue {
  return answer !== null && answer !== undefined && (typeof answer !== 'string' || answer.trim().length > 0)
}
