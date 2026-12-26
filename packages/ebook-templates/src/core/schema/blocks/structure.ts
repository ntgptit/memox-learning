import { z } from 'zod'

import { ebookAudioCueSchema } from '../audio.ts'
import { TRANSLATION_PLACEMENTS, blockBaseSchema } from './base.ts'

export const sectionHeadingBlockSchema = blockBaseSchema.extend({
  kind: z.literal('section-heading'),
  payload: z.object({
    badge: z.string().trim().min(1).optional(),
    title: z.string().trim().min(1),
    subtitle: z.string().trim().min(1).optional(),
    level: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
    audioCue: ebookAudioCueSchema.optional(),
  }),
})

export const pageNoteBlockSchema = blockBaseSchema.extend({
  kind: z.literal('page-note'),
  payload: z.object({
    tone: z.enum(['info', 'tip', 'culture', 'pronunciation', 'warning']).default('info'),
    title: z.string().trim().min(1).optional(),
    body: z.string().optional(),
    continuation: z.boolean().optional(),
    translationPlacement: z.enum(TRANSLATION_PLACEMENTS).optional(),
    marker: z
      .string()
      .trim()
      .min(1)
      .refine((marker) => Array.from(marker).length <= 4, 'marker is 1 to 4 characters')
      .optional(),
    level: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  }),
})

export const dividerBlockSchema = blockBaseSchema.extend({
  kind: z.literal('divider'),
  payload: z.object({
    style: z.enum(['solid', 'dashed', 'ornament']).default('solid'),
  }),
})
