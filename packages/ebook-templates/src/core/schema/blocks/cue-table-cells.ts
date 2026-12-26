import { z } from 'zod'

import { ebookAudioCueSchema } from '../audio.ts'
import { mediaAssetIdSchema, scopedIdSchema } from '../ids.ts'

export const cueTableCellLineSchema = z
  .object({
    lineId: scopedIdSchema,
    speaker: z.string().trim().min(1).max(12).optional(),
    groupStart: z.boolean().optional(),
    text: z.string(),
    assetId: mediaAssetIdSchema.optional(),
    alt: z.string().trim().min(1).optional(),
  })
  .superRefine((line, ctx) => {
    if (line.alt !== undefined && line.assetId === undefined) {
      ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the cell line picture, so it needs assetId' })
    }
  })

export const cueTableRichCellSchema = z
  .object({
    text: z.string(),
    cellId: scopedIdSchema.refine((id) => !id.includes(':'), 'cellId cannot use ":"').optional(),
    lines: z.array(cueTableCellLineSchema).min(1).optional(),
    audioCue: ebookAudioCueSchema.optional(),
    vocabId: scopedIdSchema.optional(),
    assetId: mediaAssetIdSchema.optional(),
    alt: z.string().trim().min(1).optional(),
    tone: z.string().trim().min(1).optional(),
    rowSpan: z.number().int().min(1).optional(),
    colSpan: z.number().int().min(1).optional(),
  })
  .superRefine((cell, ctx) => {
    if (cell.alt !== undefined && cell.assetId === undefined) {
      ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the cell picture, so it needs assetId' })
    }
  })

export const cueTableCellSchema = z.union([z.string(), cueTableRichCellSchema])

export type EbookCueTableCell = z.infer<typeof cueTableCellSchema>

export function cueTableCellText(cell: EbookCueTableCell): string {
  return typeof cell === 'string' ? cell : cell.text
}

export const CUE_TABLE_LAYOUTS = ['default', 'two-col', 'vocab-columns'] as const

export type EbookCueTableLayout = (typeof CUE_TABLE_LAYOUTS)[number]
