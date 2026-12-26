import { z } from 'zod'

import { ebookAudioCueSchema } from '../audio.ts'
import { scopedIdSchema } from '../ids.ts'
import { blockBaseSchema } from './base.ts'

export const hangeulStrokeRowSchema = z.object({
  rowId: scopedIdSchema.optional(),
  glyph: z.string().trim().min(1),
  name: z.string().trim().min(1).optional(),
  romanization: z.string().trim().min(1).optional(),
  strokes: z.array(z.string().trim().min(1)).optional(),
  practiceCount: z.number().int().min(0).max(12).optional(),
  audioCue: ebookAudioCueSchema.optional(),
})

export const hangeulStrokeTableBlockSchema = blockBaseSchema.extend({
  kind: z.literal('hangeul-stroke-table'),
  payload: z.object({
    caption: z.string().trim().min(1).optional(),
    rows: z.array(hangeulStrokeRowSchema).min(1),
  }),
})
