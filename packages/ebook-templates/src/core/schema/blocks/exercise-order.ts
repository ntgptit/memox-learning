import { z } from 'zod'

import { ebookAudioCueSchema } from '../audio.ts'
import { mediaAssetIdSchema, scopedIdSchema } from '../ids.ts'
import { exerciseBaseSchema } from './base.ts'

export const exerciseOrderItemSchema = z
  .object({
    itemId: scopedIdSchema,
    prompt: z.string().trim().min(1).optional(),
    tokens: z
      .array(
        z.object({
          optionId: scopedIdSchema,
          text: z.string().trim().min(1),
          assetId: mediaAssetIdSchema.optional(),
        }),
      )
      .min(2),
    correctOrders: z.array(z.array(scopedIdSchema).min(2)).min(1),
    hint: z.string().trim().min(1).optional(),
    assetId: mediaAssetIdSchema.optional(),
    alt: z.string().trim().min(1).optional(),
    audioCue: ebookAudioCueSchema.optional(),
  })
  .superRefine((item, ctx) => {
    if (item.alt !== undefined && item.assetId === undefined) {
      ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the item picture, so it needs assetId' })
    }
    const tokenIds = new Set(item.tokens.map((t) => t.optionId))
    for (const order of item.correctOrders) {
      if (order.length !== item.tokens.length || new Set(order).size !== item.tokens.length) {
        ctx.addIssue({ code: 'custom', path: ['correctOrders'], message: 'Each correctOrder must include every token optionId exactly once' })
        continue
      }
      for (const id of order) {
        if (!tokenIds.has(id)) {
          ctx.addIssue({ code: 'custom', path: ['correctOrders'], message: `correctOrder references unknown optionId "${id}"` })
        }
      }
    }
  })

export const exerciseOrderBlockSchema = exerciseBaseSchema.extend({
  kind: z.literal('exercise-order'),
  payload: z.object({
    prompt: z.string().trim().min(1).optional(),
    continuedPrompt: z.boolean().optional(),
    audioCue: ebookAudioCueSchema.optional(),
    mediaSize: z.literal('large').optional(),
    materialBlockIds: z.array(scopedIdSchema).min(1).optional(),
    items: z.array(exerciseOrderItemSchema).min(1),
  }),
})
