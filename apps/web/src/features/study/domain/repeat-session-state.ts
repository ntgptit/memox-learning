import { z } from 'zod'

import { UUID_PATTERN } from '@/shared/lib/ids'
import { err, ok, type Result } from '@/shared/lib/result'

import { NEW_LEARNING_STEPS } from './new-learning-flow'

export const REPEAT_MODE = 'repeat'
export const REPEAT_STATE_VERSION = 1

const uuidSchema = z.string().regex(UUID_PATTERN, 'Expected a UUID')
const distinctUuids = z
  .array(uuidSchema)
  .min(1)
  .refine((items) => new Set(items).size === items.length, 'Contains duplicates')

export const repeatStateV1Schema = z
  .object({
    deckIds: distinctUuids,
    queue: distinctUuids,
    game: z.enum(NEW_LEARNING_STEPS),
    position: z.int().nonnegative(),
    pending: z
      .object({ cardId: uuidSchema, revealed: z.boolean(), answer: z.string().nullable().optional() })
      .nullable(),
    results: z.record(uuidSchema, z.enum(['correct', 'wrong', 'forgot'])),
  })
  .superRefine((state, ctx) => {
    if (state.position >= state.queue.length) {
      ctx.addIssue({ code: 'custom', path: ['position'], message: 'Position is outside the queue' })
      return
    }
    if (state.pending !== null && state.pending.cardId !== state.queue[state.position]) {
      ctx.addIssue({ code: 'custom', path: ['pending', 'cardId'], message: 'Pending answer is not for the current card' })
    }
    const inQueue = new Set(state.queue)
    if (Object.keys(state.results).some((cardId) => !inQueue.has(cardId))) {
      ctx.addIssue({ code: 'custom', path: ['results'], message: 'Result for a card outside the queue' })
    }
  })

export type RepeatState = z.infer<typeof repeatStateV1Schema>

export function parseRepeatState(stateSchemaVersion: number, rawState: unknown): Result<RepeatState, string[]> {
  if (stateSchemaVersion !== REPEAT_STATE_VERSION) return err([`Unsupported repeat session v${stateSchemaVersion}`])
  const parsed = repeatStateV1Schema.safeParse(rawState)
  if (parsed.success) return ok(parsed.data)
  return err(parsed.error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`))
}

export function createRepeatState(deckIds: readonly string[], queue: readonly string[], game: RepeatState['game']): RepeatState {
  return repeatStateV1Schema.parse({ deckIds: [...deckIds], queue: [...queue], game, position: 0, pending: null, results: {} })
}
