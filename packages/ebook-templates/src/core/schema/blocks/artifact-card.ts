import { z } from 'zod'

import { mediaAssetIdSchema, scopedIdSchema } from '../ids.ts'
import { blockBaseSchema } from './base.ts'

export const artifactCardFieldSchema = z.object({
  fieldId: scopedIdSchema,
  label: z.string().trim().min(1),
  value: z.string().trim().min(1),
})

export const ARTIFACT_LINE_PLACEMENTS = ['opening', 'closing'] as const

export type ArtifactLinePlacement = (typeof ARTIFACT_LINE_PLACEMENTS)[number]

export const artifactCardLineSchema = z.object({
  lineId: scopedIdSchema,
  text: z.string().trim().min(1),
  placement: z.enum(ARTIFACT_LINE_PLACEMENTS).optional(),
})

export function splitArtifactLines<T extends { placement?: ArtifactLinePlacement }>(lines: readonly T[]): { opening: T[]; closing: T[] } {
  if (!lines.some((line) => line.placement !== undefined)) {
    const last = lines.at(-1)
    return { opening: lines.slice(0, -1), closing: last === undefined ? [] : [last] }
  }
  return {
    opening: lines.filter((line) => line.placement !== 'closing'),
    closing: lines.filter((line) => line.placement === 'closing'),
  }
}

export const ARTIFACT_CARD_VARIANTS = [
  'default',
  'id-card',
  'business-card',
  'blog-post',
  'memo',
  'letter',
  'sms',
  'ticket',
  'notice',
  'profile-form',
  'web-board',
  'qa-post',
  'email',
  'flyer',
  'recipe-card',
  'menu-board',
  'receipt',
  'bank-form',
  'classified-ad',
  'job-posting',
  'diary',
  'movie-card',
  'news-article',
  'headline-clipping',
  'invitation',
  'obituary',
  'bio-card',
  'dictionary-entry',
  'ad-slogan',
  'ad-banner',
  'notice-banner',
  'browser-window',
  'chalkboard-poster',
  'lyrics',
  'survey-form',
] as const

export type EbookArtifactCardKnownVariant = (typeof ARTIFACT_CARD_VARIANTS)[number]

export const artifactCardBlockSchema = blockBaseSchema.extend({
  kind: z.literal('artifact-card'),
  payload: z.object({
    variant: z.string().trim().min(1).default('default'),
    title: z.string().trim().min(1).optional(),
    avatarAssetId: mediaAssetIdSchema.optional(),
    fields: z.array(artifactCardFieldSchema).optional(),
    lines: z.array(artifactCardLineSchema).optional(),
  }),
})
