import { z } from 'zod'

import { registerCustomBlockValidator } from '../../../core/schema/index.ts'

export const TOPIK_RECIPE_PATTERN_TYPE_ID = 'topik/topik-2-recipe:recipe-pattern'

const chatPatternDataSchema = z
  .object({
    variant: z.literal('chat-pattern'),
    title: z.string().trim().min(1),
    summaryPair: z
      .object({
        leftSpeaker: z.string().trim().min(1),
        leftText: z.string().trim().min(1),
        rightSpeaker: z.string().trim().min(1),
        rightText: z.string().trim().min(1),
      })
      .strict()
      .optional(),
    turns: z
      .array(
        z
          .object({
            speaker: z.enum(['male', 'female']),
            expressions: z.array(z.string().trim().min(1)).max(12).optional(),
          })
          .strict(),
      )
      .min(1)
      .max(8),
    tip: z.string().trim().min(1).optional(),
  })
  .strict()

const formulaPatternDataSchema = z
  .object({
    variant: z.literal('formula'),
    lead: z.string().trim().min(1).optional(),
    formula: z.string().trim().min(1),
    choices: z.array(z.string().trim().min(1)).min(1).max(6).optional(),
    steps: z.array(z.string().trim().min(1)).min(1).max(6).optional(),
  })
  .strict()

export const recipePatternDataSchema = z.discriminatedUnion('variant', [
  chatPatternDataSchema,
  formulaPatternDataSchema,
])

export type RecipePatternData = z.infer<typeof recipePatternDataSchema>

registerCustomBlockValidator({
  customTypeId: TOPIK_RECIPE_PATTERN_TYPE_ID,
  payloadVersion: 1,
  schema: recipePatternDataSchema,
})
