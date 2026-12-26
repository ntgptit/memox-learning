import { z } from 'zod'

import { chartPayloadSchema, registerCustomBlockValidator } from '../../../core/schema/index.ts'

export const TOPIK_Q53_INFOGRAPHIC_TYPE_ID = 'topik/topik-2-recipe:q53-infographic'

const q53MetaItemSchema = z
  .object({
    label: z.string().trim().min(1),
    value: z.string().trim().min(1),
  })
  .strict()

const q53PanelSchema = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('chart'),
      title: z.string().trim().min(1).optional(),
      chart: chartPayloadSchema,
    })
    .strict(),
  z
    .object({
      kind: z.literal('ranked-table'),
      title: z.string().trim().min(1).optional(),
      columns: z.array(z.string().trim().min(1)).min(1).max(4).optional(),
      rows: z
        .array(
          z
            .object({
              rank: z.string().trim().min(1),
              cells: z.array(z.string().trim().min(1)).min(1).max(4),
            })
            .strict(),
        )
        .min(1),
    })
    .strict(),
  z
    .object({
      kind: z.literal('bullets'),
      title: z.string().trim().min(1).optional(),
      items: z.array(z.string().trim().min(1)).min(1),
    })
    .strict(),
])

export const q53InfographicDataSchema = z
  .object({
    layout: z.enum(['rounded', 'split-grid']).optional(),
    meta: z.array(q53MetaItemSchema).min(1).max(6).optional(),
    panels: z.array(q53PanelSchema).min(1).max(3),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.layout === 'split-grid' && data.panels.length !== 2) {
      ctx.addIssue({
        code: 'custom',
        path: ['panels'],
        message: 'split-grid layout requires exactly 2 panels',
      })
    }
    data.panels.forEach((panel, panelIdx) => {
      if (panel.kind !== 'ranked-table') return
      const expectedWidth = panel.columns?.length ?? panel.rows[0]?.cells.length ?? 0
      panel.rows.forEach((row, rowIdx) => {
        if (row.cells.length !== expectedWidth) {
          ctx.addIssue({
            code: 'custom',
            path: ['panels', panelIdx, 'rows', rowIdx, 'cells'],
            message: `ranked-table row has ${String(row.cells.length)} cells but expected ${String(expectedWidth)}`,
          })
        }
      })
    })
  })

export type Q53InfographicData = z.infer<typeof q53InfographicDataSchema>

registerCustomBlockValidator({
  customTypeId: TOPIK_Q53_INFOGRAPHIC_TYPE_ID,
  payloadVersion: 1,
  schema: q53InfographicDataSchema,
})
