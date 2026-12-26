import { z } from 'zod'

import { registerCustomBlockValidator, type CustomBlockDescriptor } from '../../../core/schema/index.ts'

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

export const recipePatternDescriptor: CustomBlockDescriptor = {
  printedTexts: (data) => {
    const texts: unknown[] = [data.title, data.tip, data.lead, data.formula]
    if (data.summaryPair && typeof data.summaryPair === 'object') {
      const pair = data.summaryPair as Record<string, unknown>
      texts.push(pair.leftSpeaker, pair.leftText, pair.rightSpeaker, pair.rightText)
    }
    const turns: unknown[] = Array.isArray(data.turns) ? data.turns : []
    for (const turn of turns) {
      if (!turn || typeof turn !== 'object') continue
      const expressions = (turn as { expressions?: unknown }).expressions
      if (Array.isArray(expressions)) texts.push(...(expressions as unknown[]))
    }
    if (Array.isArray(data.choices)) texts.push(...(data.choices as unknown[]))
    if (Array.isArray(data.steps)) texts.push(...(data.steps as unknown[]))
    return texts.filter((text) => typeof text === 'string')
  },
}

registerCustomBlockValidator({
  customTypeId: TOPIK_RECIPE_PATTERN_TYPE_ID,
  payloadVersion: 1,
  schema: recipePatternDataSchema,
  descriptor: recipePatternDescriptor,
})
