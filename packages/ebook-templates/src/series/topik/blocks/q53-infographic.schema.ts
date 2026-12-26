import { z } from 'zod'

import {
  chartPayloadSchema,
  registerCustomBlockValidator,
  type CustomBlockData,
  type CustomBlockDescriptor,
  type CustomBlockEmbeddedChart,
} from '../../../core/schema/index.ts'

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

function panelsOf(data: CustomBlockData): unknown[] {
  return Array.isArray(data.panels) ? data.panels : []
}

function idsOf(entries: unknown, key: 'categoryId' | 'seriesId'): string[] {
  if (!Array.isArray(entries)) return []
  return entries.flatMap((entry: unknown) => {
    const id = entry && typeof entry === 'object' ? (entry as Record<string, unknown>)[key] : undefined
    return typeof id === 'string' ? [id] : []
  })
}

function embeddedChartOf(chart: unknown): CustomBlockEmbeddedChart['chart'] {
  if (!chart || typeof chart !== 'object') return null
  const rec = chart as Record<string, unknown>
  return {
    ...(typeof rec.sourceNote === 'string' ? { sourceNote: rec.sourceNote } : {}),
    ...(typeof rec.captionBadge === 'string' ? { captionBadge: rec.captionBadge } : {}),
    categoryIds: idsOf(rec.categories, 'categoryId'),
    seriesIds: idsOf(rec.series, 'seriesId'),
  }
}

function panelTexts(panel: Record<string, unknown>): unknown[] {
  if (panel.kind === 'chart' && panel.chart && typeof panel.chart === 'object') return []
  if (panel.kind === 'ranked-table') {
    const columns: unknown[] = Array.isArray(panel.columns) ? panel.columns : []
    const rows: unknown[] = Array.isArray(panel.rows) ? panel.rows : []
    return [
      ...columns,
      ...rows.flatMap((row: unknown) => {
        if (!row || typeof row !== 'object') return []
        const rec = row as Record<string, unknown>
        return [rec.rank, ...(Array.isArray(rec.cells) ? (rec.cells as unknown[]) : [])]
      }),
    ]
  }
  if (panel.kind === 'bullets' && Array.isArray(panel.items)) return panel.items as unknown[]
  return []
}

/** A chart panel is a chart of Core inside the infographic: it is addressed as `<blockId>-p<index of the panel>`. */
export const q53InfographicDescriptor: CustomBlockDescriptor = {
  printedTexts: (data) => {
    const meta: unknown[] = Array.isArray(data.meta) ? data.meta : []
    const texts: unknown[] = meta.flatMap((item: unknown) => {
      if (!item || typeof item !== 'object') return []
      return [(item as Record<string, unknown>).label, (item as Record<string, unknown>).value]
    })
    for (const panel of panelsOf(data)) {
      if (!panel || typeof panel !== 'object') continue
      const rec = panel as Record<string, unknown>
      texts.push(rec.title, ...panelTexts(rec))
    }
    return texts.filter((text) => typeof text === 'string')
  },
  embeddedCharts: (data) =>
    panelsOf(data).flatMap((panel, idx) => {
      if (!panel || typeof panel !== 'object' || (panel as { kind?: unknown }).kind !== 'chart') return []
      return [{ idSuffix: `p${String(idx)}`, path: ['panels', idx], chart: embeddedChartOf((panel as { chart?: unknown }).chart) }]
    }),
}

registerCustomBlockValidator({
  customTypeId: TOPIK_Q53_INFOGRAPHIC_TYPE_ID,
  payloadVersion: 1,
  schema: q53InfographicDataSchema,
  descriptor: q53InfographicDescriptor,
})
