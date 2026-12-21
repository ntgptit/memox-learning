import type { OptionColumns } from '@/shared/lib/option-columns'

export type AuthoringSkill = 'listening' | 'reading'
export type AudioMode = 'single' | 'per_group' | 'per_question'
export type OptionKind = 'text' | 'image' | 'image_text'
export type PromptMode = 'shown' | 'hidden'
export type QuestionType = 'mcq' | 'fill'
export type ExamStatus = 'draft' | 'published'

export const AUDIO_MODES: readonly AudioMode[] = ['single', 'per_group']
export const OPTION_KINDS: readonly OptionKind[] = ['text', 'image', 'image_text']
export const OPTION_COLUMN_CHOICES: readonly OptionColumns[] = [4, 2, 1]
export const MIN_OPTIONS = 2
export const MAX_OPTIONS = 8
export const MAX_STEM_BOXES = 2
export const TRANSCRIPT_MAX = 8000
export const NEW_OPTIONS = 4

export interface ExamFrame {
  blueprintId: string
  formatCode: string
  formatName: string
  skill: AuthoringSkill
  questionCount: number
  durationSeconds: number
  maxScore: number
}

export interface NewExamDraft {
  title: string
  code: string
  blueprintId: string
  audioMode: AudioMode | null
  personal: boolean
  kind: ExamKind
}

export interface ExamPatch {
  title: string
  code: string
  audioMode: AudioMode | null
  audioMediaId: string | null
  kind?: ExamKind
}

import type { MediaRef } from '@/features/media'
import type { ExamKind } from '@/shared/lib/exam-kind'
export type { ExamKind, MediaRef }

export interface GroupExample {
  stem: string
  options: string[]
  answer: number | null
}

export interface GroupDraft {
  instruction: string
  example: GroupExample | null
  body: string
  transcript: string
  media: MediaRef | null
  audioStartMs: number | null
  optionKind: OptionKind
  optionColumns: OptionColumns
  promptMode: PromptMode
  sourceId: string | null
}

export interface OptionDraft {
  body: string
  media: MediaRef | null
}

export interface QuestionDraft {
  type: QuestionType
  prompt: string
  stemBoxes: string[]
  media: MediaRef | null
  points: number
  options: OptionDraft[]
  correct: number | null
  accepted: string[]
  explanation: string
  tagIds: string[]
}

export interface AuthoringQuestion extends QuestionDraft {
  id: string
  number: number
}

export interface GroupTemplate {
  label: string
  questionCount: number
  hasPassage: boolean
  hasPassageImage: boolean
  hasTranscript: boolean
  questionContent: 'text' | 'image'
  questionContents?: readonly ('text' | 'image')[] | null
  hasExample?: boolean
  instruction?: string
}

export function questionContentAt(template: Pick<GroupTemplate, 'questionContent' | 'questionContents'>, index: number): 'text' | 'image' {
  return template.questionContents?.[index] ?? template.questionContent
}

export function hasPictureQuestions(template: Pick<GroupTemplate, 'questionContent' | 'questionContents'>): boolean {
  return template.questionContents == null ? template.questionContent === 'image' : template.questionContents.includes('image')
}

export interface AuthoringGroup extends GroupDraft {
  id: string
  templateGroupId?: string | null
  template?: GroupTemplate | null
  position: number
  firstNumber: number
  questions: readonly AuthoringQuestion[]
}

export interface ExamAuthoring {
  exam: { id: string; title: string; code: string; status: ExamStatus; audioMode: AudioMode | null; audioMedia: MediaRef | null; personal: boolean; kind: ExamKind; kindLocked: boolean }
  frame: { formatCode: string; formatName: string; skill: AuthoringSkill; questionCount: number; durationSeconds: number; maxScore: number; points: readonly number[] | null; firstNumber?: number }
  groups: readonly AuthoringGroup[]
}

export const DEFAULT_OPTION_KIND: OptionKind = 'text'

export function blankGroup(kind: OptionKind): GroupDraft {
  return { instruction: '', example: null, body: '', transcript: '', media: null, audioStartMs: null, optionKind: kind, optionColumns: kind === 'text' ? 1 : 2, promptMode: 'shown', sourceId: null }
}

export function blankQuestion(_group: Pick<GroupDraft, 'optionKind'>, defaultPoints: number): QuestionDraft {
  return {
    type: 'mcq',
    prompt: '',
    stemBoxes: [],
    media: null,
    points: defaultPoints,
    options: Array.from({ length: NEW_OPTIONS }, () => ({ body: '', media: null })),
    correct: null,
    accepted: [],
    explanation: '',
    tagIds: [],
  }
}

export function groupRange(group: { firstNumber: number; questions: readonly { number: number }[] }): { first: number; last: number | null } {
  const first = group.questions[0]?.number ?? group.firstNumber
  return { first, last: group.questions.at(-1)?.number ?? null }
}

const RANGE_PATTERN = /[[［]\s*(\d+)\s*(?:[~～〜∼\-‐‑–—－]\s*(\d+)\s*)?[\]］]/

export function instructionRange(instruction: string): { first: number; last: number } | null {
  const match = RANGE_PATTERN.exec(instruction)
  if (match === null) return null
  const first = Number(match[1])
  const last = match[2] === undefined ? first : Number(match[2])
  return first >= 1 && last >= first ? { first, last } : null
}

export function rangeMismatch(group: { instruction: string; firstNumber: number; questions: readonly { number: number }[] }): { expected: { first: number; last: number }; actual: { first: number; last: number | null }; missing: number } | null {
  const expected = instructionRange(group.instruction)
  if (expected === null) return null
  const actual = groupRange(group)
  if (actual.first === expected.first && actual.last === expected.last) return null
  const short = expected.last - expected.first + 1 - group.questions.length
  return { expected, actual, missing: actual.first === expected.first && short > 0 ? short : 0 }
}

export const groupAnchor = (position: number): string => `exam-group-${position}`

export function groupDraftOf(group: AuthoringGroup): GroupDraft {
  const { instruction, example, body, transcript, media, audioStartMs, optionKind, optionColumns, promptMode, sourceId } = group
  return { instruction, example, body, transcript, media, audioStartMs, optionKind, optionColumns, promptMode, sourceId }
}

export function questionDraftOf(question: AuthoringQuestion): QuestionDraft {
  const { type, prompt, stemBoxes, media, points, options, correct, accepted, explanation, tagIds } = question
  return { type, prompt, stemBoxes: [...stemBoxes], media, points, options: options.map((option) => ({ ...option })), correct, accepted: [...accepted], explanation, tagIds: [...tagIds] }
}

export function nextQuestionPoints(authoring: Pick<ExamAuthoring, 'frame' | 'groups'>, groupId: string): number {
  const group = authoring.groups.find((candidate) => candidate.id === groupId)
  if (group === undefined) return authoring.frame.points?.at(-1) ?? 1
  return pointsOfNumber(authoring.frame, group.firstNumber + group.questions.length)
}

export function pointsOfNumber(frame: Pick<ExamAuthoring['frame'], 'points' | 'firstNumber'>, number: number): number {
  return framePoints(frame.points, number - (frame.firstNumber ?? 1) + 1)
}

export function framePoints(points: readonly number[] | null, number: number): number {
  if (points === null || points.length === 0) return 1
  return points[Math.max(1, Math.min(number, points.length)) - 1] ?? 1
}

const TIME_PATTERN = /^(?:(?:(\d+):)?(\d{1,2}):(\d{2})|(\d+))$/
const SECONDS_PER_MINUTE = 60
const MS_PER_SECOND = 1000

export function parseTimestamp(text: string): number | null {
  const match = TIME_PATTERN.exec(text.trim())
  if (match === null) return null
  const [, hours, minutes, seconds, plain] = match
  if (plain !== undefined) return Number(plain) * MS_PER_SECOND
  if (Number(seconds) >= SECONDS_PER_MINUTE || (hours !== undefined && Number(minutes) >= SECONDS_PER_MINUTE)) return null
  return ((Number(hours ?? 0) * SECONDS_PER_MINUTE + Number(minutes)) * SECONDS_PER_MINUTE + Number(seconds)) * MS_PER_SECOND
}

export function formatTimestamp(ms: number | null): string {
  if (ms === null) return ''
  const total = Math.floor(ms / MS_PER_SECOND)
  const hours = Math.floor(total / (SECONDS_PER_MINUTE * SECONDS_PER_MINUTE))
  const minutes = Math.floor(total / SECONDS_PER_MINUTE) % SECONDS_PER_MINUTE
  const seconds = String(total % SECONDS_PER_MINUTE).padStart(2, '0')
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`
}

export type QuestionProblem = 'prompt' | 'answer' | 'optionImage' | 'optionText'

export const DRAFT_PROBLEMS: ReadonlySet<QuestionProblem> = new Set(['answer', 'optionImage'])

export function questionProblems(draft: QuestionDraft, group: Pick<GroupDraft, 'optionKind' | 'promptMode'>): QuestionProblem[] {
  const problems: QuestionProblem[] = []
  if (draft.prompt.trim() === '' && draft.media === null && group.promptMode === 'shown') problems.push('prompt')
  if (draft.type === 'mcq') {
    if (draft.correct === null || draft.correct < 1 || draft.correct > draft.options.length) problems.push('answer')
    if (group.optionKind !== 'text' && draft.options.some((option) => option.media === null)) problems.push('optionImage')
    const textMissing = (option: OptionDraft) => option.body.trim() === '' && (group.optionKind !== 'image' || option.media === null)
    if (draft.options.some(textMissing)) problems.push('optionText')
  } else if (draft.accepted.every((answer) => answer.trim() === '')) {
    problems.push('answer')
  }
  return problems
}

export function isQuestionComplete(group: Pick<GroupDraft, 'optionKind' | 'promptMode'>, question: AuthoringQuestion): boolean {
  return questionProblems(questionDraftOf(question), group).length === 0
}

export function completeQuestionCount(groups: readonly Pick<AuthoringGroup, 'optionKind' | 'promptMode' | 'questions'>[]): number {
  return groups.reduce((sum, group) => sum + group.questions.filter((question) => isQuestionComplete(group, question)).length, 0)
}

export function mediaToPublish(authoring: Pick<ExamAuthoring, 'exam' | 'groups'>): string[] {
  const files = [
    authoring.exam.audioMedia,
    ...authoring.groups.flatMap((group) => [group.media, ...group.questions.flatMap((question) => [question.media, ...question.options.map((option) => option.media)])]),
  ]
  return [...new Set(files.filter((file): file is MediaRef => file !== null && file.status === 'draft').map((file) => file.id))]
}

export function splitAnswers(text: string): string[] {
  return text
    .split(/[\n,]/)
    .map((answer) => answer.trim())
    .filter((answer) => answer !== '')
}

export function addAnswers(accepted: readonly string[], text: string): string[] {
  const next = [...accepted]
  for (const answer of splitAnswers(text)) if (!next.includes(answer)) next.push(answer)
  return next
}

export function optionsWithPictures(options: readonly OptionDraft[], pictures: readonly MediaRef[], max: number = MAX_OPTIONS): OptionDraft[] {
  const length = Math.min(max, Math.max(options.length, pictures.length))
  return Array.from({ length }, (_, index) => {
    const option = options[index] ?? { body: '', media: null }
    const picture = pictures[index]
    return picture === undefined ? option : { ...option, media: picture }
  })
}
