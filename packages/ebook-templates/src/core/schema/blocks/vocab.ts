import { z } from 'zod'

import { blockBaseSchema, vocabEntrySchema } from './base.ts'

export const vocabGridBlockSchema = blockBaseSchema.extend({
  kind: z.literal('vocab-grid'),
  payload: z.object({
    title: z.string().trim().min(1).optional(),
    columns: z.number().int().min(1).max(4).optional(),
    entries: z.array(vocabEntrySchema).min(1),
  }),
})

export const vocabStripBlockSchema = blockBaseSchema.extend({
  kind: z.literal('vocab-strip'),
  payload: z.object({
    title: z.string().trim().min(1).optional(),
    entries: z.array(vocabEntrySchema).min(1),
  }),
})

export const glossaryBoxBlockSchema = blockBaseSchema.extend({
  kind: z.literal('glossary-box'),
  payload: z.object({
    title: z.string().trim().min(1).optional(),
    entries: z.array(vocabEntrySchema).min(1),
  }),
})
