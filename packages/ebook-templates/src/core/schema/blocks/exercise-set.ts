import { z } from 'zod'

import { ebookAudioCueSchema } from '../audio.ts'
import { mediaAssetIdSchema, scopedIdSchema } from '../ids.ts'
import { countWongojiPackedRows } from '../wongoji.ts'
import { exerciseBaseSchema } from './base.ts'
import { exerciseChoiceBlockSchema, exerciseChoiceItemSchema } from './exercise-choice.ts'
import { exerciseFillBlockSchema, exerciseFillItemSchema, hasNonGivenFillTarget } from './exercise-fill.ts'
import { exerciseFillItemSegments, exerciseFillSegmentAnswerId, isExerciseFillContextItem } from './exercise-fill-segments.ts'
import { exerciseMatchBlockSchema } from './exercise-match.ts'
import { exerciseOrderBlockSchema } from './exercise-order.ts'
import { exerciseTableAnswerCells, exerciseTableBlockSchema } from './exercise-table.ts'
import { exerciseWriteBlockSchema } from './exercise-write.ts'

const exerciseSetPartFields = {
  partId: scopedIdSchema,
  prompt: z.string().trim().min(1).optional(),
}

const exerciseSetPartPayloadLimits = {
  prompt: z.never().optional(),
  audioCue: z.never().optional(),
  assetId: z.never().optional(),
}

export const exerciseSetPartSchema = z.discriminatedUnion('kind', [
  z.object({
    ...exerciseSetPartFields,
    kind: z.literal('exercise-fill'),
    payload: exerciseFillBlockSchema.shape.payload.safeExtend({
      ...exerciseSetPartPayloadLimits,
      items: z.array(exerciseFillItemSchema).min(1),
      groups: z.never().optional(),
    }),
  }),
  z.object({
    ...exerciseSetPartFields,
    kind: z.literal('exercise-choice'),
    payload: exerciseChoiceBlockSchema.shape.payload.safeExtend({
      ...exerciseSetPartPayloadLimits,
      items: z.array(exerciseChoiceItemSchema).min(1),
      groups: z.never().optional(),
    }),
  }),
  z.object({
    ...exerciseSetPartFields,
    kind: z.literal('exercise-match'),
    payload: exerciseMatchBlockSchema.shape.payload.safeExtend(exerciseSetPartPayloadLimits),
  }),
  z.object({
    ...exerciseSetPartFields,
    kind: z.literal('exercise-order'),
    payload: exerciseOrderBlockSchema.shape.payload.safeExtend(exerciseSetPartPayloadLimits),
  }),
  z.object({
    ...exerciseSetPartFields,
    kind: z.literal('exercise-write'),
    payload: exerciseWriteBlockSchema.shape.payload.safeExtend({
      ...exerciseSetPartPayloadLimits,
      surface: z.enum(['default', 'notebook', 'email', 'letter-pad']).optional(),
      replayOf: z.never().optional(),
    }),
  }),
  z.object({
    ...exerciseSetPartFields,
    kind: z.literal('exercise-table'),
    payload: exerciseTableBlockSchema.shape.payload.safeExtend(exerciseSetPartPayloadLimits),
  }),
])

export type ExerciseSetPart = z.infer<typeof exerciseSetPartSchema>

export function exerciseSetPartAnswerIds(part: ExerciseSetPart): string[] {
  switch (part.kind) {
    case 'exercise-fill':
      return part.payload.items.flatMap((item) => {
        if (isExerciseFillContextItem(item)) return []
        if (item.segments === undefined && item.lines === undefined) return [item.itemId]
        return exerciseFillItemSegments(item).flatMap((segment) => {
          const id = exerciseFillSegmentAnswerId(segment)
          return id === null ? [] : [id]
        })
      })
    case 'exercise-match':
      return part.payload.leftItems.map((item) => item.itemId)
    case 'exercise-table':
      return exerciseTableAnswerCells(part.payload.rows).map((cell) => cell.itemId)
    case 'exercise-choice':
    case 'exercise-order':
    case 'exercise-write':
      return part.payload.items.map((item) => item.itemId)
  }
}

export function exerciseSetPartAnswerableIds(part: ExerciseSetPart): string[] {
  switch (part.kind) {
    case 'exercise-fill':
      return part.payload.items.flatMap((item) => {
        if (isExerciseFillContextItem(item)) return []
        if (item.segments === undefined && item.lines === undefined) return [item.itemId]
        return exerciseFillItemSegments(item).flatMap((segment) => {
          if (segment.kind !== 'text' && segment.given === true) return []
          const id = exerciseFillSegmentAnswerId(segment)
          return id === null ? [] : [id]
        })
      })
    case 'exercise-choice':
      return part.payload.items.filter((item) => item.given !== true).map((item) => item.itemId)
    case 'exercise-match':
      return part.payload.leftItems.filter((item) => item.given !== true).map((item) => item.itemId)
    case 'exercise-table':
      return exerciseTableAnswerCells(part.payload.rows).map((cell) => cell.itemId)
    case 'exercise-order':
    case 'exercise-write':
      return part.payload.items.map((item) => item.itemId)
  }
}

function exerciseSetPartItems(part: ExerciseSetPart): ReadonlyArray<{ itemId: string; audioCue?: unknown; translationSource?: unknown }> {
  if (part.kind === 'exercise-table') return []
  return part.kind === 'exercise-match' ? part.payload.leftItems : part.payload.items
}

function refineExerciseSet(
  block: { blockId: string; payload: { assetId?: string; alt?: string; parts: readonly ExerciseSetPart[] } },
  ctx: z.RefinementCtx,
): void {
  if (block.blockId.includes(':')) {
    ctx.addIssue({ code: 'custom', path: ['blockId'], message: 'an exercise-set cannot use ":" in blockId' })
  }
  if (block.payload.alt !== undefined && block.payload.assetId === undefined) {
    ctx.addIssue({ code: 'custom', path: ['payload', 'alt'], message: 'alt describes the shared picture, so it needs assetId' })
  }
  const seenPartIds = new Set<string>()
  block.payload.parts.forEach((part, partIdx) => {
    const partPath = ['payload', 'parts', partIdx]
    if (part.partId.includes(':')) ctx.addIssue({ code: 'custom', path: [...partPath, 'partId'], message: 'partId cannot use ":"' })
    if (seenPartIds.has(part.partId)) {
      ctx.addIssue({ code: 'custom', path: [...partPath, 'partId'], message: `duplicate partId "${part.partId}"` })
    }
    seenPartIds.add(part.partId)
    exerciseSetPartItems(part).forEach((item, itemIdx) => {
      const itemPath = [...partPath, 'payload', part.kind === 'exercise-match' ? 'leftItems' : 'items', itemIdx]
      if (item.itemId.includes(':')) ctx.addIssue({ code: 'custom', path: [...itemPath, 'itemId'], message: 'an item of an exercise-set cannot use ":"' })
      if (item.audioCue !== undefined) {
        ctx.addIssue({ code: 'custom', path: [...itemPath, 'audioCue'], message: 'only the shared prompt of an exercise-set has audio' })
      }
      if (item.translationSource !== undefined) {
        ctx.addIssue({ code: 'custom', path: [...itemPath, 'translationSource'], message: 'an exercise-set part cannot hold a translation exercise' })
      }
    })
    for (const answerId of exerciseSetPartAnswerIds(part)) {
      if (answerId.includes(':')) ctx.addIssue({ code: 'custom', path: partPath, message: `answer id "${answerId}" of an exercise-set cannot use ":"` })
    }
    if (part.kind === 'exercise-fill' && !hasNonGivenFillTarget(part.payload.items)) {
      ctx.addIssue({ code: 'custom', path: partPath, message: 'exercise-fill part must have at least one non-given item to answer' })
    }
    if (part.kind === 'exercise-choice' && part.payload.items.every((item) => item.given === true)) {
      ctx.addIssue({ code: 'custom', path: partPath, message: 'exercise-choice part must have at least one non-given item to answer' })
    }
    if (part.kind === 'exercise-match' && part.payload.leftItems.every((item) => item.given === true)) {
      ctx.addIssue({ code: 'custom', path: partPath, message: 'exercise-match part must have at least one non-given item to answer' })
    }
    if (part.kind === 'exercise-write') {
      part.payload.items.forEach((item, itemIdx) => {
        const itemPath = [...partPath, 'payload', 'items', itemIdx]
        if (item.exampleGridLabel !== undefined && item.exampleGridText === undefined) {
          ctx.addIssue({
            code: 'custom',
            path: [...itemPath, 'exampleGridLabel'],
            message: 'exampleGridLabel requires exampleGridText',
          })
        }
        if (item.exampleGridText !== undefined) {
          if (part.payload.surface !== 'notebook') {
            ctx.addIssue({
              code: 'custom',
              path: [...itemPath, 'exampleGridText'],
              message: 'exampleGridText requires surface "notebook"',
            })
          }
          if (item.displayModelInGrid === true) {
            ctx.addIssue({
              code: 'custom',
              path: [...itemPath, 'exampleGridText'],
              message: 'exampleGridText cannot be combined with displayModelInGrid',
            })
          }
          if (countWongojiPackedRows(item.exampleGridText) > 2) {
            ctx.addIssue({
              code: 'custom',
              path: [...itemPath, 'exampleGridText'],
              message: 'exampleGridText must fit within 2 wongoji rows (20 cells per row)',
            })
          }
        }
      })
    }
  })
}

export const exerciseSetBlockSchema = exerciseBaseSchema.extend({
  kind: z.literal('exercise-set'),
  payload: z.object({
    prompt: z.string().trim().min(1).optional(),
    continuedPrompt: z.boolean().optional(),
    audioCue: ebookAudioCueSchema.optional(),
    assetId: mediaAssetIdSchema.optional(),
    alt: z.string().trim().min(1).optional(),
    materialBlockIds: z.array(scopedIdSchema).min(1).optional(),
    parts: z.array(exerciseSetPartSchema).min(2),
  }),
}).superRefine(refineExerciseSet)
