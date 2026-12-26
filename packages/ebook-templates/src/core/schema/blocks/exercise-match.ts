import { z } from 'zod'

import { ebookAudioCueSchema } from '../audio.ts'
import { mediaAssetIdSchema, scopedIdSchema } from '../ids.ts'
import { exerciseBaseSchema, flagCodeSchema } from './base.ts'

export const exerciseMatchBlockSchema = exerciseBaseSchema.extend({
  kind: z.literal('exercise-match'),
  payload: z
    .object({
      prompt: z.string().trim().min(1).optional(),
      continuedPrompt: z.boolean().optional(),
      audioCue: ebookAudioCueSchema.optional(),
      mediaSize: z.literal('large').optional(),
      materialBlockIds: z.array(scopedIdSchema).min(1).optional(),
      wordBank: z.array(z.string().trim().min(1)).optional(),
      columnHeads: z.tuple([z.string().trim().min(1), z.string().trim().min(1)]).optional(),
      leftItems: z
        .array(
          z
            .object({
              itemId: scopedIdSchema,
              sourceLabel: z.string().trim().min(1).max(8).optional(),
              label: z.string().trim().min(1),
              labelHidden: z.boolean().optional(),
              given: z.boolean().optional(),
              assetId: mediaAssetIdSchema.optional(),
              alt: z.string().trim().min(1).optional(),
              flagCode: flagCodeSchema.optional(),
              audioCue: ebookAudioCueSchema.optional(),
            })
            .superRefine((item, ctx) => {
              if (item.alt !== undefined && item.assetId === undefined) {
                ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the item picture, so it needs assetId' })
              }
              if (item.labelHidden === true && item.assetId === undefined && item.flagCode === undefined) {
                ctx.addIssue({ code: 'custom', path: ['labelHidden'], message: 'labelHidden requires assetId or flagCode' })
              }
            }),
        )
        .min(2),
      rightOptions: z
        .array(
          z
            .object({
              optionId: scopedIdSchema,
              label: z.string().trim().min(1),
              labelHidden: z.boolean().optional(),
              assetId: mediaAssetIdSchema.optional(),
              alt: z.string().trim().min(1).optional(),
              flagCode: flagCodeSchema.optional(),
            })
            .superRefine((opt, ctx) => {
              if (opt.alt !== undefined && opt.assetId === undefined) {
                ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the option picture, so it needs assetId' })
              }
              if (opt.labelHidden === true && opt.assetId === undefined && opt.flagCode === undefined) {
                ctx.addIssue({ code: 'custom', path: ['labelHidden'], message: 'labelHidden requires assetId or flagCode' })
              }
            }),
        )
        .min(2),
      pairs: z
        .array(
          z.object({
            itemId: scopedIdSchema,
            optionId: scopedIdSchema,
          }),
        )
        .min(2),
      groups: z
        .array(
          z.object({
            itemIds: z.array(scopedIdSchema).min(1),
            optionIds: z.array(scopedIdSchema).min(2),
          }),
        )
        .min(2)
        .optional(),
    })
    .superRefine((payload, ctx) => {
      const leftSet = new Set(payload.leftItems.map((item) => item.itemId))
      const rightSet = new Set(payload.rightOptions.map((opt) => opt.optionId))
      const pairedLeftIds = new Set(payload.pairs.map((pair) => pair.itemId))
      if (payload.leftItems.every((item) => item.given === true)) {
        ctx.addIssue({ code: 'custom', path: ['leftItems'], message: 'exercise-match block must have at least one non-given item to answer' })
      }
      payload.leftItems.forEach((item, idx) => {
        if (item.given === true && !pairedLeftIds.has(item.itemId)) {
          ctx.addIssue({ code: 'custom', path: ['leftItems', idx, 'given'], message: `given leftItem "${item.itemId}" must have a matching pair` })
        }
      })
      for (const pair of payload.pairs) {
        if (!leftSet.has(pair.itemId)) {
          ctx.addIssue({ code: 'custom', path: ['pairs'], message: `pair itemId "${pair.itemId}" not found in leftItems` })
        }
        if (!rightSet.has(pair.optionId)) {
          ctx.addIssue({ code: 'custom', path: ['pairs'], message: `pair optionId "${pair.optionId}" not found in rightOptions` })
        }
      }
      if (payload.groups === undefined) return
      const itemGroup = new Map<string, number>()
      const optionGroup = new Map<string, number>()
      payload.groups.forEach((group, groupIdx) => {
        for (const itemId of group.itemIds) {
          if (!leftSet.has(itemId)) {
            ctx.addIssue({ code: 'custom', path: ['groups', groupIdx, 'itemIds'], message: `group itemId "${itemId}" not found in leftItems` })
          } else if (itemGroup.has(itemId)) {
            ctx.addIssue({ code: 'custom', path: ['groups', groupIdx, 'itemIds'], message: `itemId "${itemId}" belongs to more than one group` })
          } else {
            itemGroup.set(itemId, groupIdx)
          }
        }
        for (const optionId of group.optionIds) {
          if (!rightSet.has(optionId)) {
            ctx.addIssue({ code: 'custom', path: ['groups', groupIdx, 'optionIds'], message: `group optionId "${optionId}" not found in rightOptions` })
          } else if (optionGroup.has(optionId)) {
            ctx.addIssue({ code: 'custom', path: ['groups', groupIdx, 'optionIds'], message: `optionId "${optionId}" belongs to more than one group` })
          } else {
            optionGroup.set(optionId, groupIdx)
          }
        }
      })
      for (const itemId of leftSet) {
        if (!itemGroup.has(itemId)) ctx.addIssue({ code: 'custom', path: ['groups'], message: `itemId "${itemId}" is in no group` })
      }
      for (const optionId of rightSet) {
        if (!optionGroup.has(optionId)) ctx.addIssue({ code: 'custom', path: ['groups'], message: `optionId "${optionId}" is in no group` })
      }
      for (const pair of payload.pairs) {
        const itemIdx = itemGroup.get(pair.itemId)
        const optionIdx = optionGroup.get(pair.optionId)
        if (itemIdx !== undefined && optionIdx !== undefined && itemIdx !== optionIdx) {
          ctx.addIssue({ code: 'custom', path: ['pairs'], message: `pair "${pair.itemId}" → "${pair.optionId}" crosses groups` })
        }
      }
    }),
})
