import { z } from 'zod'

import { ebookAudioCueSchema } from '../audio.ts'
import { mediaAssetIdSchema, scopedIdSchema } from '../ids.ts'
import { EXERCISE_PROMPT_PLACEMENTS, exerciseBaseSchema, flagCodeSchema, refineBubblesFirst } from './base.ts'
import {
  type ExerciseFillSegment,
  exerciseFillItemSegments,
  exerciseFillLineSchema,
  exerciseFillSegmentAnswerId,
  exerciseFillSegmentSchema,
  refineExerciseFillContextItem,
  refineFillBlankSegment,
  refineTargetLabelPlacements,
} from './exercise-fill-segments.ts'
import { exerciseBlockItems, exerciseFillItemGroupSchema, refineExerciseItemGroups } from './exercise-groups.ts'

export const exerciseFillItemSchema = z
  .object({
    itemId: scopedIdSchema,
    isContext: z.boolean().optional(),
    sourceLabel: z.string().trim().min(1).max(8).optional(),
    prompt: z.string().trim().min(1).optional(),
    promptBefore: z.string().optional(),
    promptAfter: z.string().optional(),
    acceptedAnswers: z.array(z.string().trim().min(1)).min(1).optional(),
    segments: z.array(exerciseFillSegmentSchema).min(1).optional(),
    lines: z.array(exerciseFillLineSchema).min(1).optional(),
    speaker: z.string().trim().min(1).optional(),
    caseSensitive: z.boolean().optional(),
    ignorePunctuation: z.boolean().optional(),
    ignoreWhitespace: z.boolean().optional(),
    hint: z.string().trim().min(1).optional(),
    assetId: mediaAssetIdSchema.optional(),
    alt: z.string().trim().min(1).optional(),
    /** Names the book prints on the picture of this item, from left to right. */
    pictureNames: z.array(z.string().trim().min(1)).min(1).max(4).optional(),
    flagCode: flagCodeSchema.optional(),
    audioCue: ebookAudioCueSchema.optional(),
  })
  .superRefine((item, ctx) => {
    if (item.alt !== undefined && item.assetId === undefined) {
      ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the item picture, so it needs assetId' })
    }
    if (item.pictureNames !== undefined && item.assetId === undefined) {
      ctx.addIssue({ code: 'custom', path: ['pictureNames'], message: 'pictureNames are printed on the item picture, so they need assetId' })
    }
    if (item.lines !== undefined && item.segments !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['lines'], message: 'an exercise-fill item cannot define both lines and segments' })
      return
    }
    refineBubblesFirst(item.lines ?? [], ctx)
    if (item.isContext === true) {
      refineExerciseFillContextItem(item, ctx)
      return
    }
    if (item.segments !== undefined || item.lines !== undefined) {
      const segEntries: Array<{ segment: ExerciseFillSegment; path: Array<string | number> }> =
        item.lines !== undefined
          ? item.lines.flatMap((line, lineIdx) =>
              line.segments.map((segment, segIdx) => ({ segment, path: ['lines', lineIdx, 'segments', segIdx] })),
            )
          : (item.segments ?? []).map((segment, segIdx) => ({ segment, path: ['segments', segIdx] }))
      const answerIds = segEntries.flatMap(({ segment }) => {
        const id = exerciseFillSegmentAnswerId(segment)
        return id === null ? [] : [id]
      })
      if (answerIds.length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: [item.lines !== undefined ? 'lines' : 'segments'],
          message: 'segments must include at least one blank or choice segment',
        })
      }
      const seenAnswerIds = new Set<string>()
      for (const answerId of answerIds) {
        if (seenAnswerIds.has(answerId)) {
          ctx.addIssue({
            code: 'custom',
            path: [item.lines !== undefined ? 'lines' : 'segments'],
            message: `Duplicate blankId or choiceId "${answerId}" within item "${item.itemId}"`,
          })
        }
        seenAnswerIds.add(answerId)
      }
      if (item.lines !== undefined) {
        item.lines.forEach((line, lineIdx) => refineTargetLabelPlacements(line.segments, ['lines', lineIdx, 'segments'], ctx))
      } else if (item.segments !== undefined) {
        refineTargetLabelPlacements(item.segments, ['segments'], ctx)
      }
      for (const { segment, path } of segEntries) {
        if (segment.kind === 'blank') refineFillBlankSegment(segment, path, ctx)
        if (segment.kind !== 'choice') continue
        const optionIds = segment.options.map((opt) => opt.optionId)
        if (new Set(optionIds).size !== optionIds.length) {
          ctx.addIssue({ code: 'custom', path: [...path, 'options'], message: 'choice segment options must have unique optionIds' })
        }
        if (!optionIds.includes(segment.correctOptionId)) {
          ctx.addIssue({
            code: 'custom',
            path: [...path, 'correctOptionId'],
            message: `correctOptionId "${segment.correctOptionId}" does not exist in the choice segment options`,
          })
        }
      }
      return
    }

    if (item.promptBefore === undefined && item.assetId === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['promptBefore'],
        message: 'Single-blank exercise-fill item needs promptBefore or assetId (a picture prompt) when segments is omitted',
      })
    }
    if (item.acceptedAnswers === undefined || item.acceptedAnswers.length === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['acceptedAnswers'],
        message: 'Single-blank exercise-fill item requires acceptedAnswers when segments is omitted',
      })
    }
  })

export function hasNonGivenFillTarget(items: ReadonlyArray<z.infer<typeof exerciseFillItemSchema>>): boolean {
  for (const item of items) {
    if (item.isContext === true) continue
    if (item.segments === undefined && item.lines === undefined) return true
    if (exerciseFillItemSegments(item).some((seg) => seg.kind !== 'text' && seg.given !== true)) return true
  }
  return false
}

export function hasGivenFillTarget(items: ReadonlyArray<z.infer<typeof exerciseFillItemSchema>>): boolean {
  for (const item of items) {
    if (item.isContext === true) continue
    if (item.segments !== undefined || item.lines !== undefined) {
      if (exerciseFillItemSegments(item).some((seg) => seg.kind !== 'text' && seg.given === true)) return true
    }
  }
  return false
}

export const exerciseFillBlockSchema = exerciseBaseSchema.extend({
  kind: z.literal('exercise-fill'),
  payload: z.object({
    prompt: z.string().trim().min(1).optional(),
    continuedPrompt: z.boolean().optional(),
    promptPlacement: z.enum(EXERCISE_PROMPT_PLACEMENTS).optional(),
    itemNumbers: z.literal('none').optional(),
    audioCue: ebookAudioCueSchema.optional(),
    layout: z.enum(['sentences', 'dialogue']).optional(),
    columns: z.union([z.literal(2), z.literal(3)]).optional(),
    surface: z.string().trim().min(1).optional(),
    mediaSize: z.literal('large').optional(),
    mediaPlacement: z.literal('above').optional(),
    materialBlockIds: z.array(scopedIdSchema).min(1).optional(),
    wordBank: z.array(z.string().trim().min(1)).optional(),
    items: z.array(exerciseFillItemSchema).min(1).optional(),
    groups: z.array(exerciseFillItemGroupSchema(exerciseFillItemSchema)).optional(),
  }),
}).superRefine((block, ctx) => {
  refineExerciseItemGroups(block, ctx)
  if (block.payload.groups !== undefined && block.payload.layout === 'dialogue') {
    ctx.addIssue({ code: 'custom', path: ['payload', 'groups'], message: 'groups cannot be used with the dialogue layout' })
  }
  const items = exerciseBlockItems(block.payload)
  if (items.length > 0 && !hasNonGivenFillTarget(items) && !hasGivenFillTarget(items)) {
    ctx.addIssue({ code: 'custom', path: ['payload'], message: 'exercise-fill block must have at least one non-given item to answer' })
  }
})
