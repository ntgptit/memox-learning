import { z } from 'zod'

import { customTypeIdSchema } from '../ids.ts'
import { blockBaseSchema } from './base.ts'

export const customBlockSchema = blockBaseSchema.extend({
  kind: z.literal('custom'),
  exerciseVersion: z.number().int().min(1).optional(),
  payload: z.object({
    customTypeId: customTypeIdSchema,
    payloadVersion: z.number().int().min(1),
    fallbackText: z.string().trim().min(1),
    data: z.record(z.string(), z.unknown()),
  }),
})
