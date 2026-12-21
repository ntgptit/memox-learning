import { formatTimestamp, parseTimestamp, questionContentAt, questionDraftOf, type AudioMode, type AuthoringGroup, type GroupTemplate, type MediaRef, type QuestionDraft } from './exam-authoring'

export type FlowStep = { kind: 'audio' } | { kind: 'passage' } | { kind: 'question'; index: number }

export type FlowMissing = { kind: 'audio' } | { kind: 'audioStart' } | { kind: 'passage' } | { kind: 'image' } | { kind: 'prompt' } | { kind: 'options'; positions: readonly number[] } | { kind: 'optionMedia'; positions: readonly number[] } | { kind: 'correct' }

export interface FlowDrafts {
  passage: string
  groupMedia: MediaRef | null
  transcript: string
  audioStart: string
  audioMode: AudioMode | null
  questions: QuestionDraft[]
}

export const PREVIEW_SCOPES = ['one', 'upto'] as const
export type PreviewScope = (typeof PREVIEW_SCOPES)[number]

export type TemplateGroup = AuthoringGroup & { template: GroupTemplate }

export function isTemplateGroup(group: AuthoringGroup): group is TemplateGroup {
  return group.template !== undefined && group.template !== null
}

export const hasPassageStep = (template: GroupTemplate): boolean => template.hasPassage || template.hasPassageImage

export const hasAudioStep = (template: GroupTemplate): boolean => template.hasTranscript

export function flowStepsOf(group: Pick<AuthoringGroup, 'questions'> & { template: GroupTemplate }): FlowStep[] {
  const count = Math.max(group.template.questionCount, group.questions.length)
  return [...(hasAudioStep(group.template) ? [{ kind: 'audio' } as const] : []), ...(hasPassageStep(group.template) ? [{ kind: 'passage' } as const] : []), ...Array.from({ length: count }, (_, index) => ({ kind: 'question', index }) as const)]
}

export function draftsOf(group: AuthoringGroup, audioMode: AudioMode | null = null): FlowDrafts {
  return { passage: group.body, groupMedia: group.media, transcript: group.transcript, audioStart: formatTimestamp(group.audioStartMs), audioMode, questions: group.questions.map(questionDraftOf) }
}

export function missingOf(group: AuthoringGroup & { template: GroupTemplate }, drafts: FlowDrafts, step: FlowStep): FlowMissing[] {
  if (step.kind === 'audio') {
    const missing: FlowMissing[] = []
    if (drafts.audioMode === 'single' && drafts.audioStart.trim() !== '' && parseTimestamp(drafts.audioStart) === null) missing.push({ kind: 'audioStart' })
    return missing
  }
  if (step.kind === 'passage') {
    const filled = group.template.hasPassageImage ? drafts.groupMedia !== null : drafts.passage.trim() !== ''
    return filled ? [] : [{ kind: group.template.hasPassageImage ? 'image' : 'passage' }]
  }
  const draft = drafts.questions[step.index]
  if (draft === undefined) return [{ kind: 'options', positions: [1, 2, 3, 4] }]
  const missing: FlowMissing[] = []
  if (questionContentAt(group.template, step.index) !== 'image' && group.promptMode === 'shown' && draft.prompt.trim() === '') missing.push({ kind: 'prompt' })
  if (group.optionKind !== 'image') {
    const empty = draft.options.flatMap((option, at) => (option.body.trim() === '' ? [at + 1] : []))
    if (empty.length > 0) missing.push({ kind: 'options', positions: empty })
  }
  if (group.optionKind !== 'text') {
    const noFile = draft.options.flatMap((option, at) => (option.media === null ? [at + 1] : []))
    if (noFile.length > 0) missing.push({ kind: 'optionMedia', positions: noFile })
  }
  if (draft.correct === null) missing.push({ kind: 'correct' })
  return missing
}

export function blockingOf(group: Pick<AuthoringGroup, 'optionKind'>, missing: readonly FlowMissing[]): FlowMissing[] {
  return missing.filter((one) => one.kind !== 'optionMedia' && !(one.kind === 'correct' && group.optionKind === 'image'))
}

export function firstGroupToWrite(groups: readonly AuthoringGroup[]): string | null {
  const withTemplate = groups.filter(isTemplateGroup)
  const open = withTemplate.find((group) => {
    const drafts = draftsOf(group)
    return flowStepsOf(group).some((step) => step.kind === 'question' && missingOf(group, drafts, step).length > 0)
  })
  return (open ?? withTemplate[0])?.id ?? null
}

function isUntouched(drafts: FlowDrafts): boolean {
  const blankQuestion = (draft: QuestionDraft) =>
    draft.prompt.trim() === '' && draft.media === null && draft.correct === null && draft.accepted.every((answer) => answer.trim() === '') && draft.options.every((option) => option.body.trim() === '' && option.media === null)
  return drafts.passage.trim() === '' && drafts.transcript.trim() === '' && drafts.audioStart.trim() === '' && drafts.questions.every(blankQuestion)
}

export function firstOpenStep(group: AuthoringGroup & { template: GroupTemplate }, drafts: FlowDrafts, steps: readonly FlowStep[]): number {
  if (steps[0]?.kind === 'audio' && isUntouched(drafts)) return 0
  const open = steps.findIndex((step) => missingOf(group, drafts, step).length > 0)
  return open === -1 ? steps.length - 1 : open
}

export function completeSteps(group: AuthoringGroup & { template: GroupTemplate }, drafts: FlowDrafts, steps: readonly FlowStep[]): number {
  const open = steps.findIndex((step) => missingOf(group, drafts, step).length > 0)
  return open === -1 ? steps.length : open
}

export interface StepSummary {
  kind: 'audio' | 'passage' | 'question'
  text: string
  correct: number | null
}

export function summaryOf(group: AuthoringGroup & { template: GroupTemplate }, drafts: FlowDrafts, step: FlowStep): StepSummary {
  if (step.kind === 'audio') return { kind: 'audio', text: drafts.groupMedia?.name ?? drafts.audioStart, correct: null }
  if (step.kind === 'passage') return { kind: 'passage', text: drafts.passage.trim().slice(0, 60), correct: null }
  const draft = drafts.questions[step.index]
  const text = questionContentAt(group.template, step.index) === 'image' || group.promptMode === 'hidden' ? '' : (draft?.prompt.trim().slice(0, 40) ?? '')
  return { kind: 'question', text, correct: draft?.correct ?? null }
}

export interface PreviewQuestion {
  ref: string
  number: number
  type: 'mcq'
  prompt: string
  points: number
  media: { id: string; kind: string } | null
  options: { position: number; body: string; media: { id: string; kind: string } | null }[]
  stemBoxes: string[]
  optionColumns: 1 | 2 | 4
}

export interface PreviewGroup {
  ref: string
  skill: 'listening' | 'reading'
  kind: 'passage' | 'audio' | 'none'
  body: string
  media: { id: string; kind: string } | null
  audioStartMs: number | null
  instruction: string
  example: null
  format: { code: string; optionStyle: 'text' | 'image'; promptMode: 'shown' | 'hidden'; optionKind: 'text' | 'image' | 'image_text' }
  questions: PreviewQuestion[]
}

export interface PreviewStep {
  question: PreviewQuestion
  group: PreviewGroup
}

const imageRef = (media: MediaRef | null): { id: string; kind: string } | null => (media === null ? null : { id: media.id, kind: media.kind })

export function previewStepsOf(group: AuthoringGroup & { template: GroupTemplate }, skill: 'listening' | 'reading', drafts: FlowDrafts, step: FlowStep, scope: PreviewScope): PreviewStep[] {
  const questions: PreviewQuestion[] = drafts.questions.map((draft, index) => ({
    ref: `q${group.firstNumber + index}`,
    number: group.questions[index]?.number ?? group.firstNumber + index,
    type: 'mcq',
    prompt: group.promptMode === 'hidden' || questionContentAt(group.template, index) === 'image' ? '' : draft.prompt,
    points: draft.points,
    media: questionContentAt(group.template, index) === 'image' ? imageRef(draft.media) : null,
    options: draft.options.map((option, at) => ({
      position: at + 1,
      body: group.optionKind === 'image' ? String(at + 1) : option.body.trim() === '' ? '…' : option.body,
      media: group.optionKind === 'text' ? null : imageRef(option.media),
    })),
    stemBoxes: draft.stemBoxes,
    optionColumns: group.optionColumns,
  }))
  const shared: PreviewGroup = {
    ref: group.id,
    skill,
    kind: hasPassageStep(group.template) ? 'passage' : skill === 'listening' ? 'audio' : 'none',
    body: drafts.passage,
    media: imageRef(drafts.groupMedia),
    audioStartMs: drafts.audioMode === 'single' ? parseTimestamp(drafts.audioStart) : null,
    instruction: group.instruction,
    example: null,
    format: { code: group.template.label, optionStyle: group.optionKind === 'text' ? 'text' : 'image', promptMode: group.promptMode, optionKind: group.optionKind },
    questions,
  }
  const at = step.kind === 'question' ? step.index : 0
  const indexes = scope === 'upto' ? Array.from({ length: at + 1 }, (_, index) => index) : [at]
  return indexes.flatMap((index) => (questions[index] === undefined ? [] : [{ question: questions[index], group: shared }]))
}

export function mediaIdsOf(drafts: FlowDrafts): string[] {
  const ids = new Set<string>()
  if (drafts.groupMedia !== null) ids.add(drafts.groupMedia.id)
  for (const question of drafts.questions) {
    if (question.media !== null) ids.add(question.media.id)
    for (const option of question.options) if (option.media !== null) ids.add(option.media.id)
  }
  return [...ids]
}
