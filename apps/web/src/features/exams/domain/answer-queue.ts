import { z } from 'zod'

import type { AnswerValue } from './exam-model'

export interface PendingSave {
  ref: string
  answer: AnswerValue | null
  timeMs: number
  timeOnly?: true
}

export function enqueue(queue: readonly PendingSave[], save: PendingSave): PendingSave[] {
  const earlier = queue.find((item) => item.ref === save.ref)
  const timeMs = Math.max(save.timeMs, earlier?.timeMs ?? 0)
  const merged: PendingSave = save.timeOnly === true && earlier !== undefined ? { ...earlier, timeMs } : { ...save, timeMs }
  return [...queue.filter((item) => item.ref !== save.ref), merged]
}

export function settle(queue: readonly PendingSave[], sent: PendingSave): PendingSave[] {
  return queue.filter((item) => item.ref !== sent.ref || item.answer !== sent.answer || item.timeMs !== sent.timeMs || item.timeOnly !== sent.timeOnly)
}

export function drop(queue: readonly PendingSave[], ref: string): PendingSave[] {
  return queue.filter((item) => item.ref !== ref)
}

const STORAGE_PREFIX = 'studybloom.exam.pending.v1.'

const pendingSave = z.object({
  ref: z.string(),
  answer: z.union([z.number(), z.string()]).nullable(),
  timeMs: z.number(),
  timeOnly: z.literal(true).optional(),
})

export function loadQueue(storage: Pick<Storage, 'getItem'>, attemptId: string): PendingSave[] {
  try {
    const stored = storage.getItem(STORAGE_PREFIX + attemptId)
    if (stored === null) return []
    const parsed: unknown = JSON.parse(stored)
    return Array.isArray(parsed) ? parsed.flatMap((item) => {
      const save = pendingSave.safeParse(item)
      return save.success ? [save.data] : []
    }) : []
  } catch {
    return []
  }
}

export function storeQueue(storage: Pick<Storage, 'setItem' | 'removeItem'>, attemptId: string, queue: readonly PendingSave[]): void {
  try {
    if (queue.length === 0) storage.removeItem(STORAGE_PREFIX + attemptId)
    else storage.setItem(STORAGE_PREFIX + attemptId, JSON.stringify(queue))
  } catch {
  }
}
