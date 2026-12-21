import { isAnswerCorrect } from './exam-grading'
import { hasAnswer, questionSteps, type AnswerValue, type ExamGroup, type QuestionStep, type RightAnswer, type Skill } from './exam-model'
import { isMistakeDue, isMistakeMastered, type MistakeVaultEntry } from './mistake-srs'
import { percent } from './result-summary'

export const DEFAULT_SPRINT_COUNT = 5
export const MICRO_SPRINT_SECONDS = 300

export interface MicroSprintFilter {
  skill?: Skill | null
  count?: number
  prioritizeMistakes?: boolean
  focusInstruction?: string | null
  versionId?: string | null
  questionRef?: string | null
  refs?: readonly string[]
}

export interface MicroSprintPlan {
  steps: MicroSprintStep[]
  targetMissing: boolean
}

export interface QuestionKey {
  rightAnswer: RightAnswer
  explanation: string
}

export interface DownloadedExamSource {
  versionId: string
  examId: string
  examTitle: string
  groups: readonly ExamGroup[]
  keys: Readonly<Record<string, QuestionKey>>
  transcripts: Readonly<Record<string, string>>
}

export type SprintReason = 'due_mistake' | 'mistake' | 'focus' | 'practice'

export interface MicroSprintStep {
  versionId: string
  examId: string
  examTitle: string
  step: QuestionStep
  rightAnswer: RightAnswer
  explanation: string
  transcript: string
  mistakeId: string | null
  reason: SprintReason
}

export interface SprintAnswer {
  value: AnswerValue
  checked: boolean
  correct: boolean | null
}

export interface MicroSprintSummary {
  total: number
  answered: number
  correct: number
  accuracyPercent: number
  mistakesReviewed: number
  mistakesCorrect: number
}

const REASON_RANK: Record<SprintReason, number> = { due_mistake: 0, mistake: 1, focus: 2, practice: 3 }

export function normalizeInstruction(text: string): string {
  return text.replace(/^[\s※]*\[[^\]]*\]\s*/u, '').normalize('NFC').replace(/\s+/g, ' ').trim().toLocaleLowerCase()
}

function spread(key: string, seed: number): number {
  let hash = 2166136261 ^ seed
  for (let i = 0; i < key.length; i += 1) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619)
  return hash >>> 0
}

export function sprintCandidates(sources: readonly DownloadedExamSource[], mistakes: readonly MistakeVaultEntry[], filter: MicroSprintFilter, nowMs: number): MicroSprintStep[] {
  const skill = filter.skill ?? null
  const prioritize = filter.prioritizeMistakes !== false
  const focus = filter.focusInstruction === null || filter.focusInstruction === undefined ? '' : normalizeInstruction(filter.focusInstruction)
  const vault = new Map(mistakes.filter((entry) => !isMistakeMastered(entry)).map((entry) => [`${entry.versionId}:${entry.questionRef}`, entry]))
  return sources.flatMap((source) =>
    questionSteps(source.groups).flatMap((step): MicroSprintStep[] => {
      if (skill !== null && step.group.skill !== skill) return []
      const key = source.keys[step.question.ref]
      if (key === undefined) return []
      const focused = focus !== '' && normalizeInstruction(step.group.instruction) === focus
      if (focus !== '' && !focused) return []
      const mistake = vault.get(`${source.versionId}:${step.question.ref}`) ?? null
      const reason: SprintReason =
        prioritize && mistake !== null ? (isMistakeDue(mistake, nowMs) ? 'due_mistake' : 'mistake') : focused ? 'focus' : 'practice'
      return [
        {
          versionId: source.versionId,
          examId: source.examId,
          examTitle: source.examTitle,
          step,
          rightAnswer: key.rightAnswer,
          explanation: key.explanation,
          transcript: source.transcripts[step.group.ref] ?? '',
          mistakeId: mistake?.id ?? null,
          reason,
        },
      ]
    }),
  )
}

export function buildMicroSprint(
  sources: readonly DownloadedExamSource[],
  mistakes: readonly MistakeVaultEntry[],
  filter: MicroSprintFilter = {},
  nowMs: number = Date.now(),
  seed = 0,
): MicroSprintStep[] {
  const count = Math.max(1, Math.trunc(filter.count ?? DEFAULT_SPRINT_COUNT))
  const byId = new Map(mistakes.map((entry) => [entry.id, entry]))
  const mistakeOrder = (step: MicroSprintStep) => {
    const entry = step.mistakeId === null ? undefined : byId.get(step.mistakeId)
    return entry === undefined ? 0 : entry.box * 1000 - entry.wrongCount
  }
  const targetVersion = filter.versionId ?? null
  const targetRef = filter.questionRef ?? null
  const isTarget = (step: MicroSprintStep) =>
    targetRef !== null && step.step.question.ref === targetRef && (targetVersion === null || step.versionId === targetVersion) ? 0 : 1
  return sprintCandidates(sources, mistakes, filter, nowMs)
    .toSorted(
      (a, b) =>
        isTarget(a) - isTarget(b) ||
        REASON_RANK[a.reason] - REASON_RANK[b.reason] ||
        mistakeOrder(a) - mistakeOrder(b) ||
        spread(`${a.versionId}:${a.step.question.ref}`, seed) - spread(`${b.versionId}:${b.step.question.ref}`, seed),
    )
    .slice(0, count)
}

function targetedSteps(sources: readonly DownloadedExamSource[], mistakes: readonly MistakeVaultEntry[], filter: MicroSprintFilter, nowMs: number, versionId: string, refs: readonly string[]): MicroSprintPlan {
  const source = sources.find((candidate) => candidate.versionId === versionId)
  if (source === undefined) return { steps: [], targetMissing: true }
  const byRef = new Map(sprintCandidates([source], mistakes, { ...filter, skill: null, focusInstruction: null }, nowMs).map((step) => [step.step.question.ref, step]))
  const distinctRefs = [...new Set(refs)]
  const steps = distinctRefs.flatMap((ref) => {
    const step = byRef.get(ref)
    return step === undefined ? [] : [step]
  })
  if (steps.length === 0 || steps.length < distinctRefs.length) return { steps: [], targetMissing: true }
  return { steps, targetMissing: false }
}

export function planMicroSprint(
  sources: readonly DownloadedExamSource[],
  mistakes: readonly MistakeVaultEntry[],
  filter: MicroSprintFilter = {},
  nowMs: number = Date.now(),
  seed = 0,
): MicroSprintPlan {
  const versionId = filter.versionId ?? null
  const refs = filter.refs ?? []
  if (versionId !== null && refs.length > 0) return targetedSteps(sources, mistakes, filter, nowMs, versionId, refs)
  const questionRef = filter.questionRef ?? null
  if (versionId !== null && questionRef !== null) {
    const target = targetedSteps(sources, mistakes, filter, nowMs, versionId, [questionRef])
    const [first] = target.steps
    if (target.targetMissing || first === undefined) return target
    const count = Math.max(1, Math.trunc(filter.count ?? DEFAULT_SPRINT_COUNT))
    const targetKey = sprintStepKey(first)
    const rest = buildMicroSprint(sources, mistakes, filter, nowMs, seed).filter((step) => sprintStepKey(step) !== targetKey)
    return { steps: [...target.steps, ...rest].slice(0, count), targetMissing: false }
  }
  return { steps: buildMicroSprint(sources, mistakes, filter, nowMs, seed), targetMissing: false }
}

export function gradeSprintAnswer(step: MicroSprintStep, value: AnswerValue): boolean {
  return isAnswerCorrect(step.step.question.type, step.rightAnswer, value)
}

export function sprintStepKey(step: Pick<MicroSprintStep, 'versionId' | 'step'>): string {
  return `${step.versionId}:${step.step.question.ref}`
}

export function summarizeMicroSprint(steps: readonly MicroSprintStep[], answers: Readonly<Record<string, SprintAnswer>>): MicroSprintSummary {
  let answered = 0
  let correct = 0
  let mistakesReviewed = 0
  let mistakesCorrect = 0
  for (const step of steps) {
    const answer = answers[sprintStepKey(step)]
    if (answer === undefined || !answer.checked || !hasAnswer(answer.value)) continue
    answered += 1
    if (answer.correct === true) correct += 1
    if (step.mistakeId !== null) {
      mistakesReviewed += 1
      if (answer.correct === true) mistakesCorrect += 1
    }
  }
  return { total: steps.length, answered, correct, accuracyPercent: percent(correct, answered), mistakesReviewed, mistakesCorrect }
}
