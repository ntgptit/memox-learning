import { z } from 'zod'

import { UUID_PATTERN } from '@/shared/lib/ids'
import { err, ok, type Result } from '@/shared/lib/result'

import { NEW_LEARNING_STEPS, stepIndex, type NewLearningStep } from './new-learning-flow'

export const NEW_LEARNING_MODE = 'new_learning'
export const NEW_LEARNING_STATE_VERSION = 4

const uuidSchema = z.string().regex(UUID_PATTERN, 'Expected a UUID')

const stepSchema = z.enum(NEW_LEARNING_STEPS)
const answerOutcomeSchema = z.enum(['correct', 'wrong'])

const pendingAnswerSchema = z.object({
  cardId: uuidSchema,
  revealed: z.boolean(),
  answer: z.string().nullable().optional(),
})

const stepsSchema = z
  .array(stepSchema)
  .min(1)
  .refine((steps) => steps.every((step, index) => index === 0 || stepIndex(steps[index - 1]!) < stepIndex(step)), {
    message: 'Steps must be unique and in New Learning order',
  })

const languagePairSchema = z.object({
  firstLanguageId: z.int().positive(),
  secondLanguageId: z.int().positive(),
})

export type SessionLanguagePair = z.infer<typeof languagePairSchema>

export type LearningScope = string | SessionLanguagePair

const newLearningStateV3Object = z.object({
    deckId: uuidSchema.nullable(),
    languagePair: languagePairSchema.nullable(),
    queue: z.array(uuidSchema).min(1),
    steps: stepsSchema,
    currentStep: stepSchema,
    position: z.int().nonnegative(),
    replayQueue: z.array(uuidSchema),
    replaying: z.boolean(),
    pending: pendingAnswerSchema.nullable(),
    results: z.partialRecord(stepSchema, z.record(uuidSchema, answerOutcomeSchema)),
})

type SnapshotShape = z.infer<typeof newLearningStateV3Object>

function checkSnapshot(state: SnapshotShape, ctx: z.RefinementCtx): void {
    if ((state.deckId === null) === (state.languagePair === null)) {
      ctx.addIssue({ code: 'custom', path: ['languagePair'], message: 'A deck has no language pair; the root needs one' })
    }
    if (new Set(state.queue).size !== state.queue.length) {
      ctx.addIssue({ code: 'custom', path: ['queue'], message: 'Queue contains duplicate cards' })
    }
    if (!state.steps.includes(state.currentStep)) {
      ctx.addIssue({ code: 'custom', path: ['currentStep'], message: 'Current step is not enabled' })
    }
    if (state.position >= state.queue.length) {
      ctx.addIssue({ code: 'custom', path: ['position'], message: 'Position is outside the queue' })
      return
    }
    const inQueue = new Set(state.queue)
    if (new Set(state.replayQueue).size !== state.replayQueue.length || !state.replayQueue.every((cardId) => inQueue.has(cardId))) {
      ctx.addIssue({ code: 'custom', path: ['replayQueue'], message: 'Replay queue must hold distinct cards of the queue' })
      return
    }
    if (state.replaying && state.replayQueue.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['replaying'], message: 'Nothing to replay' })
      return
    }
    if (state.pending !== null && state.pending.cardId !== currentCardOf(state)) {
      ctx.addIssue({ code: 'custom', path: ['pending', 'cardId'], message: 'Pending answer is not for the current card' })
    }
}

export const newLearningStateV3Schema = newLearningStateV3Object.superRefine(checkSnapshot)

export const newLearningStateV4Schema = newLearningStateV3Object
  .extend({ learned: z.array(uuidSchema) })
  .superRefine((state, ctx) => {
    checkSnapshot(state, ctx)
    const inQueue = new Set(state.queue)
    if (new Set(state.learned).size !== state.learned.length || !state.learned.every((cardId) => inQueue.has(cardId))) {
      ctx.addIssue({ code: 'custom', path: ['learned'], message: 'Learned must hold distinct cards of the queue' })
      return
    }
    if (state.learned.length > 0 && state.currentStep !== state.steps.at(-1)) {
      ctx.addIssue({ code: 'custom', path: ['learned'], message: 'Nothing is learned before the last game' })
    }
  })

export type NewLearningStateV3 = z.infer<typeof newLearningStateV3Schema>

export type NewLearningState = z.infer<typeof newLearningStateV4Schema>
export type PendingAnswer = z.infer<typeof pendingAnswerSchema>

export function parseStudySessionState(
  studyMode: string,
  stateSchemaVersion: number,
  rawState: unknown,
): Result<NewLearningState, string[]> {
  if (studyMode !== NEW_LEARNING_MODE || (stateSchemaVersion !== NEW_LEARNING_STATE_VERSION && stateSchemaVersion !== 3)) {
    return err([`Unsupported study session ${studyMode} v${stateSchemaVersion}`])
  }
  const parsed = stateSchemaVersion === 3 ? parseV3AsV4(rawState) : newLearningStateV4Schema.safeParse(rawState)
  if (parsed.success) {
    return ok(parsed.data)
  }
  return err(parsed.error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`))
}

function parseV3AsV4(rawState: unknown) {
  const parsed = newLearningStateV3Schema.safeParse(rawState)
  if (!parsed.success) return parsed
  const state = parsed.data
  const last = state.steps.at(-1)
  const learned =
    last !== undefined && state.currentStep === last
      ? state.queue.filter((cardId) => state.results[last]?.[cardId] === 'correct')
      : []
  return newLearningStateV4Schema.safeParse({ ...state, learned })
}

export function currentCardOf(state: Pick<NewLearningState, 'queue' | 'position' | 'replayQueue' | 'replaying'>): string | undefined {
  return state.replaying ? state.replayQueue[0] : state.queue[state.position]
}

export function currentStepProgress(state: Pick<NewLearningState, 'queue' | 'position' | 'replayQueue' | 'replaying'>): { done: number; total: number } {
  const total = state.queue.length
  return { done: state.replaying ? total - state.replayQueue.length : state.position, total }
}

export function scopeOf(state: Pick<NewLearningState, 'deckId' | 'languagePair'>): LearningScope | null {
  return state.deckId ?? state.languagePair
}

export function sameScope(left: LearningScope | null, right: LearningScope): boolean {
  if (left === null || typeof left === 'string' || typeof right === 'string') return left === right
  return left.firstLanguageId === right.firstLanguageId && left.secondLanguageId === right.secondLanguageId
}

export function createNewLearningState(
  scope: LearningScope,
  queue: readonly string[],
  steps: readonly NewLearningStep[] = NEW_LEARNING_STEPS,
): NewLearningState {
  const enabled = NEW_LEARNING_STEPS.filter((step) => steps.includes(step))
  return newLearningStateV4Schema.parse({
    deckId: typeof scope === 'string' ? scope : null,
    languagePair: typeof scope === 'string' ? null : scope,
    queue: [...queue],
    steps: enabled,
    currentStep: enabled[0],
    position: 0,
    replayQueue: [],
    replaying: false,
    pending: null,
    results: {},
    learned: [],
  })
}
