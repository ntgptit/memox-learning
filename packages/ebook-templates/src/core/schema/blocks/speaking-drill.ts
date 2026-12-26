import { z } from 'zod'

import { ebookAudioCueSchema } from '../audio.ts'
import { mediaAssetIdSchema, scopedIdSchema } from '../ids.ts'
import { blockBaseSchema, exerciseNumberSchema, flagCodeSchema } from './base.ts'

export const speakingDrillModelLineSchema = z.object({
  lineId: scopedIdSchema,
  speaker: z.string().trim().min(1).optional(),
  text: z.string().trim().min(1),
  audioCue: ebookAudioCueSchema.optional(),
})

export const speakingDrillSampleLineSchema = z.object({
  speaker: z.string().trim().min(1).optional(),
  text: z.string().trim().min(1),
})

export const speakingDrillCuePairSchema = z.object({
  itemId: scopedIdSchema,
  chips: z.array(z.string().trim().min(1)).min(1),
  struckChips: z.array(z.string().trim().min(1)).optional(),
  flagCode: flagCodeSchema.optional(),
  assetId: mediaAssetIdSchema.optional(),
  sampleAnswer: z.string().trim().min(1).optional(),
  sampleLines: z.array(speakingDrillSampleLineSchema).min(1).optional(),
})

export const SPEAKING_DRILL_VARIANTS = ['default', 'memo-card', 'cue-table'] as const

export type EbookSpeakingDrillKnownVariant = (typeof SPEAKING_DRILL_VARIANTS)[number]

export const speakingDrillBlockSchema = blockBaseSchema.extend({
  exerciseNumber: exerciseNumberSchema,
  kind: z.literal('speaking-drill'),
  payload: z.object({
    prompt: z.string().trim().min(1).optional(),
    audioCue: ebookAudioCueSchema.optional(),
    modelLabel: z.string().trim().min(1).optional(),
    modelLines: z.array(speakingDrillModelLineSchema).min(1),
    modelAssetId: mediaAssetIdSchema.optional(),
    modelAlt: z.string().trim().min(1).optional(),
    cuePairs: z.array(speakingDrillCuePairSchema).optional(),
    variant: z.string().trim().min(1).optional(),
  }),
})
