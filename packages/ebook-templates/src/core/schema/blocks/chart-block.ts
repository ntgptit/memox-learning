import { z } from 'zod'

import { chartPayloadSchema } from '../chart.ts'
import { blockBaseSchema } from './base.ts'

export const chartBlockSchema = blockBaseSchema
  .extend({
    kind: z.literal('chart'),
    fallbackText: z.string().trim().min(1),
    payload: chartPayloadSchema,
  })
  .superRefine((block, ctx) => {
    if (block.blockId.includes(':')) ctx.addIssue({ code: 'custom', path: ['blockId'], message: 'a chart cannot use ":" in blockId' })
  })
