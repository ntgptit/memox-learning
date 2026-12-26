import { z } from 'zod'

import { ebookAudioCueSchema } from '../audio.ts'
import { mediaAssetIdSchema, scopedIdSchema } from '../ids.ts'
import { BLOCK_FRAME_STYLES, LINE_BUBBLES, TRANSLATION_PLACEMENTS, blockBaseSchema, highlightedTermSchema, widthPercentSchema } from './base.ts'

export const dialogueLineSchema = z
  .object({
    lineId: scopedIdSchema,
    speakerId: scopedIdSchema,
    text: z.string().trim().min(1),
    audioCue: ebookAudioCueSchema.optional(),
    highlightedTerms: z.array(highlightedTermSchema).optional(),
    assetId: mediaAssetIdSchema.optional(),
    alt: z.string().trim().min(1).optional(),
    groupStart: z.boolean().optional(),
    bubble: z.enum(LINE_BUBBLES).optional(),
  })
  .superRefine((line, ctx) => {
    if (line.alt !== undefined && line.assetId === undefined) {
      ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the line picture, so it needs assetId' })
    }
  })

export const dialogueBlockSchema = blockBaseSchema.extend({
  kind: z.literal('dialogue'),
  payload: z.object({
    title: z.string().trim().min(1).optional(),
    audioCue: ebookAudioCueSchema.optional(),
    revealAfterCheck: z.never().optional(),
    speakers: z
      .array(
        z.object({
          speakerId: scopedIdSchema,
          name: z.string().trim().min(1),
          avatarAssetId: mediaAssetIdSchema.optional(),
        }),
      )
      .min(1),
    lines: z.array(dialogueLineSchema).min(1),
  }),
})

export const readingPassageParagraphSchema = z.object({
  lineId: scopedIdSchema,
  speaker: z.string().trim().min(1).optional(),
  avatarAssetId: mediaAssetIdSchema.optional(),
  text: z.string().trim().min(1),
  audioCue: ebookAudioCueSchema.optional(),
  highlightedTerms: z.array(highlightedTermSchema).optional(),
  marker: z
    .string()
    .trim()
    .min(1)
    .refine((marker) => Array.from(marker).length <= 3, 'marker is 1 to 3 characters')
    .optional(),
})

export const readingPassageBlockSchema = blockBaseSchema.extend({
  kind: z.literal('reading-passage'),
  payload: z
    .object({
      title: z.string().trim().min(1).optional(),
      audioCue: ebookAudioCueSchema.optional(),
      columns: z.union([z.literal(2), z.literal(3)]).optional(),
      paragraphs: z.array(readingPassageParagraphSchema).min(1),
    })
    .superRefine((payload, ctx) => {
      const seenMarkers = new Set<string>()
      payload.paragraphs.forEach((para, idx) => {
        if (para.marker === undefined) return
        if (seenMarkers.has(para.marker)) {
          ctx.addIssue({ code: 'custom', path: ['paragraphs', idx, 'marker'], message: `duplicate paragraph marker "${para.marker}"` })
        }
        seenMarkers.add(para.marker)
      })
    }),
})

export const grammarBoxBlockSchema = blockBaseSchema.extend({
  kind: z.literal('grammar-box'),
  payload: z.object({
    title: z.string().trim().min(1),
    pattern: z.string().trim().min(1),
    explanation: z.string().optional(),
    /** The cue-table right after this box when the book prints it between the explanation and the examples. */
    tableBlockId: scopedIdSchema.optional(),
    /** The page ends after the explanation; the next page repeats the examples in an example-box. */
    examplesOnNextPage: z.literal(true).optional(),
    examples: z
      .array(
        z.object({
          lineId: scopedIdSchema,
          speaker: z.string().trim().min(1).optional(),
          text: z.string().trim().min(1),
          audioCue: ebookAudioCueSchema.optional(),
        }),
      )
      .min(1),
  }),
})

export const EXAMPLE_BOX_VARIANTS = ['default', 'bogi', 'ordering', 'spiral-outline'] as const

export type EbookExampleBoxVariant = (typeof EXAMPLE_BOX_VARIANTS)[number]

function checkExampleColumns(
  payload: { columns?: number; lines: ReadonlyArray<{ role?: string; column?: number }> },
  ctx: z.RefinementCtx,
): void {
  if (!payload.lines.some((line) => line.column !== undefined)) return
  if (payload.columns === undefined) {
    ctx.addIssue({ code: 'custom', path: ['columns'], message: 'lines[].column needs columns on the example-box' })
    return
  }
  for (const [idx, line] of payload.lines.entries()) {
    if (line.role === 'caption') continue
    const path = ['lines', idx, 'column']
    if (line.column === undefined) {
      ctx.addIssue({ code: 'custom', path, message: 'column must be declared on every line once one line declares it' })
    } else if (line.column > payload.columns) {
      ctx.addIssue({ code: 'custom', path, message: `column ${String(line.column)} exceeds columns ${String(payload.columns)}` })
    }
  }
}

export const exampleBoxBlockSchema = blockBaseSchema.extend({
  kind: z.literal('example-box'),
  payload: z.object({
    label: z.string().trim().min(1).optional(),
    variant: z.enum(EXAMPLE_BOX_VARIANTS).optional(),
    columns: z.union([z.literal(2), z.literal(3)]).optional(),
    translationPlacement: z.enum(TRANSLATION_PLACEMENTS).optional(),
    widthPercent: widthPercentSchema,
    /** Width of the picture column of lines with a picture, in percent of the block. */
    mediaWidthPercent: widthPercentSchema,
    frameStyle: z.enum(BLOCK_FRAME_STYLES).optional(),
    lines: z
      .array(
        z
          .object({
            lineId: scopedIdSchema,
            speaker: z.string().trim().min(1).optional(),
            text: z.string().trim().min(1),
            audioCue: ebookAudioCueSchema.optional(),
            role: z.enum(['callout', 'caption']).optional(),
            assetId: mediaAssetIdSchema.optional(),
            alt: z.string().trim().min(1).optional(),
            groupStart: z.boolean().optional(),
            bullet: z.boolean().optional(),
            column: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
          })
          .superRefine((line, ctx) => {
            if (line.alt !== undefined && line.assetId === undefined) {
              ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the line picture, so it needs assetId' })
            }
          }),
      )
      .min(1),
  }).superRefine(checkExampleColumns),
})
