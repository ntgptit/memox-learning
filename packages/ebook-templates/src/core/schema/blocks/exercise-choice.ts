import { z } from 'zod'

import { ebookAudioCueSchema } from '../audio.ts'
import { chartPayloadSchema } from '../chart.ts'
import { mediaAssetIdSchema, scopedIdSchema } from '../ids.ts'
import { LINE_BUBBLES, exerciseBaseSchema, exerciseItemSourceFields, flagCodeSchema, refineBubblesFirst } from './base.ts'
import { exerciseBlockItems, exerciseItemGroupSchema, refineExerciseItemGroups } from './exercise-groups.ts'

export const exerciseChoiceOptionSchema = z.object({
  optionId: scopedIdSchema,
  label: z.string().trim().min(1),
  assetId: mediaAssetIdSchema.optional(),
  assetIds: z.array(mediaAssetIdSchema).min(2).max(4).optional(),
  flagCode: flagCodeSchema.optional(),
  chart: chartPayloadSchema.optional(),
})

export const exerciseChoiceLineSchema = z.object({
  lineId: scopedIdSchema,
  speaker: z.string().trim().min(1).optional(),
  bubble: z.enum(LINE_BUBBLES).optional(),
  text: z.string().trim().min(1),
})

export const exerciseChoiceItemSchema = z
  .object({
    itemId: scopedIdSchema,
    prompt: z.string().trim().min(1).optional(),
    lines: z.array(exerciseChoiceLineSchema).min(1).optional(),
    multiple: z.boolean().optional(),
    ungraded: z.boolean().optional(),
    given: z.boolean().optional(),
    choiceLayout: z.enum(['stack', 'row']).optional(),
    options: z.array(exerciseChoiceOptionSchema).min(2),
    correctOptionIds: z.array(scopedIdSchema).min(1).optional(),
    correction: z.string().trim().min(1).optional(),
    hint: z.string().trim().min(1).optional(),
    assetId: mediaAssetIdSchema.optional(),
    alt: z.string().trim().min(1).optional(),
    flagCode: flagCodeSchema.optional(),
    audioCue: ebookAudioCueSchema.optional(),
    ...exerciseItemSourceFields,
  })
  .superRefine((item, ctx) => {
    if (item.alt !== undefined && item.assetId === undefined) {
      ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the item picture, so it needs assetId' })
    }
    refineBubblesFirst(item.lines ?? [], ctx)
    const optionSet = new Set(item.options.map((opt) => opt.optionId))
    item.options.forEach((opt, optIdx) => {
      if (opt.chart !== undefined && (opt.assetId !== undefined || opt.assetIds !== undefined || opt.flagCode !== undefined)) {
        ctx.addIssue({ code: 'custom', path: ['options', optIdx, 'chart'], message: 'chart cannot be combined with assetId, assetIds or flagCode' })
      }
      if (opt.assetIds === undefined) return
      if (opt.assetId !== undefined || opt.flagCode !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['options', optIdx, 'assetIds'], message: 'assetIds cannot be combined with assetId or flagCode' })
      }
      if (new Set(opt.assetIds.map((id) => id.toLowerCase())).size !== opt.assetIds.length) {
        ctx.addIssue({ code: 'custom', path: ['options', optIdx, 'assetIds'], message: 'assetIds must not repeat an asset' })
      }
    })
    if (item.given === true && item.ungraded === true) {
      ctx.addIssue({ code: 'custom', path: ['given'], message: 'a given choice item cannot be ungraded' })
    }
    if (item.ungraded === true) {
      if (item.correctOptionIds !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['correctOptionIds'], message: 'an ungraded item has no correctOptionIds' })
      }
      return
    }
    if (item.correctOptionIds === undefined) {
      ctx.addIssue({ code: 'custom', path: ['correctOptionIds'], message: 'correctOptionIds is required unless the item is ungraded' })
      return
    }
    for (const correctId of item.correctOptionIds) {
      if (!optionSet.has(correctId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['correctOptionIds'],
          message: `correctOptionId "${correctId}" does not exist in options`,
        })
      }
    }
    if (!item.multiple && item.correctOptionIds.length !== 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['correctOptionIds'],
        message: 'Single-choice item must specify exactly 1 correctOptionId',
      })
    }
  })

export const exerciseChoiceBlockSchema = exerciseBaseSchema.extend({
  kind: z.literal('exercise-choice'),
  payload: z.object({
    prompt: z.string().trim().min(1).optional(),
    continuedPrompt: z.boolean().optional(),
    audioCue: ebookAudioCueSchema.optional(),
    mediaSize: z.literal('large').optional(),
    materialBlockIds: z.array(scopedIdSchema).min(1).optional(),
    items: z.array(exerciseChoiceItemSchema).min(1).optional(),
    groups: z.array(exerciseItemGroupSchema(exerciseChoiceItemSchema)).optional(),
  }),
}).superRefine((block, ctx) => {
  refineExerciseItemGroups(block, ctx)
  const items = exerciseBlockItems(block.payload)
  if (items.length > 0 && items.every((item) => item.given === true)) {
    ctx.addIssue({ code: 'custom', path: ['payload'], message: 'exercise-choice block must have at least one non-given item to answer' })
  }
})
