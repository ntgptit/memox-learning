import { z } from 'zod'

import { ebookAudioCueSchema } from '../audio.ts'
import { mediaAssetIdSchema, scopedIdSchema } from '../ids.ts'
import { BLOCK_FRAME_STYLES, DIAGRAM_LABEL_STYLES, DIAGRAM_LABEL_TRANSLATIONS, PICTURE_SIDES, blockBaseSchema, widthPercentSchema } from './base.ts'

export const illustrationGalleryItemSchema = z.object({
  itemId: scopedIdSchema,
  assetId: mediaAssetIdSchema,
  alt: z.string().trim().min(1),
  caption: z.string().trim().min(1).optional(),
})

export const illustrationGalleryBlockSchema = blockBaseSchema.extend({
  kind: z.literal('illustration-gallery'),
  payload: z.object({
    items: z.array(illustrationGalleryItemSchema).min(1),
    columns: z.union([z.literal(2), z.literal(3)]).optional(),
    widthPercent: widthPercentSchema,
    frameStyle: z.enum(BLOCK_FRAME_STYLES).optional(),
  }),
})

export const illustrationBlockSchema = blockBaseSchema.extend({
  kind: z.literal('illustration'),
  payload: z.object({
    assetId: mediaAssetIdSchema,
    alt: z.string().trim().min(1),
    caption: z.string().trim().min(1).optional(),
    aspectRatio: z.string().trim().min(1).optional(),
    zoomable: z.boolean().optional(),
    widthPercent: widthPercentSchema,
    besideNext: z.enum(PICTURE_SIDES).optional(),
  }),
})

export const labeledDiagramBlockSchema = blockBaseSchema.extend({
  kind: z.literal('labeled-diagram'),
  payload: z.object({
    assetId: mediaAssetIdSchema,
    alt: z.string().trim().min(1),
    caption: z.string().trim().min(1).optional(),
    zoomable: z.boolean().optional(),
    widthPercent: widthPercentSchema,
    labelStyle: z.enum(DIAGRAM_LABEL_STYLES).optional(),
    labelTranslation: z.enum(DIAGRAM_LABEL_TRANSLATIONS).optional(),
    hotspots: z
      .array(
        z.object({
          itemId: scopedIdSchema,
          label: z.string().trim().min(1),
          marker: z.string().trim().min(1).max(4).optional(),
          x: z.number().min(0).max(100),
          y: z.number().min(0).max(100),
          audioCue: ebookAudioCueSchema.optional(),
          vocabId: scopedIdSchema.optional(),
        }),
      )
      .min(1),
  }),
})
