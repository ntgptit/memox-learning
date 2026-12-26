import { z } from 'zod'

import { ebookAudioCueSchema } from '../audio.ts'
import { mediaAssetIdSchema, scopedIdSchema } from '../ids.ts'
import { countWongojiPackedRows } from '../wongoji.ts'
import { exerciseBaseSchema, exerciseItemSourceFields } from './base.ts'

export const TRANSLATION_SOURCE_LANGUAGE_REGEX = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/

export const translationSourceSchema = z
  .object({
    languageCode: z.string().regex(TRANSLATION_SOURCE_LANGUAGE_REGEX, 'languageCode must be a language code such as "vi"'),
  })
  .strict()

function refineExerciseWriteReplay(
  block: {
    blockId: string
    payload: { audioCue?: unknown; surface?: string; replayOf?: { blockId: string }; responseLanguage?: string; items: ReadonlyArray<{ audioCue?: unknown }> }
  },
  ctx: z.RefinementCtx,
): void {
  const { replayOf } = block.payload
  if (block.payload.responseLanguage !== undefined && block.payload.surface === 'translation') {
    ctx.addIssue({ code: 'custom', path: ['payload', 'responseLanguage'], message: 'a translation surface is answered in the source language of the book, so it has no responseLanguage' })
  }
  if (replayOf === undefined) return
  if (block.payload.audioCue !== undefined || block.payload.items.some((item) => item.audioCue !== undefined)) {
    ctx.addIssue({ code: 'custom', path: ['payload', 'replayOf'], message: 'a block with replayOf plays the audio of its target, so it has no audioCue of its own' })
  }
  if (replayOf.blockId === block.blockId) {
    ctx.addIssue({ code: 'custom', path: ['payload', 'replayOf', 'blockId'], message: 'replayOf cannot point at its own block' })
  }
}

export const exerciseWriteBlockSchema = exerciseBaseSchema.extend({
  kind: z.literal('exercise-write'),
  payload: z.object({
    prompt: z.string().trim().min(1).optional(),
    continuedPrompt: z.boolean().optional(),
    audioCue: ebookAudioCueSchema.optional(),
    mediaSize: z.literal('large').optional(),
    materialBlockIds: z.array(scopedIdSchema).min(1).optional(),
    surface: z.enum(['default', 'notebook', 'translation', 'email', 'letter-pad']).optional(),
    replayOf: z.object({ blockId: scopedIdSchema }).strict().optional(),
    responseLanguage: z.string().regex(TRANSLATION_SOURCE_LANGUAGE_REGEX, 'responseLanguage must be a language code such as "vi"').optional(),
    items: z
      .array(
        z
          .object({
            itemId: scopedIdSchema,
            prompt: z.string().trim().min(1).optional(),
            minChars: z.number().int().min(1).optional(),
            maxChars: z.number().int().min(1).optional(),
            sampleAnswer: z.string().trim().min(1).optional(),
            displayModelInGrid: z.boolean().optional(),
            exampleGridLabel: z.string().trim().min(1).max(60).optional(),
            exampleGridText: z.string().trim().min(1).max(160).optional(),
            hint: z.string().trim().min(1).optional(),
            assetId: mediaAssetIdSchema.optional(),
            alt: z.string().trim().min(1).optional(),
            audioCue: ebookAudioCueSchema.optional(),
            translationSource: translationSourceSchema.optional(),
            cueChips: z.array(z.string().trim().min(1)).min(1).max(4).optional(),
            ...exerciseItemSourceFields,
          })
          .superRefine((item, ctx) => {
            if (item.alt !== undefined && item.assetId === undefined) {
              ctx.addIssue({ code: 'custom', path: ['alt'], message: 'alt describes the item picture, so it needs assetId' })
            }
          }),
      )
      .min(1),
  }),
}).superRefine((block, ctx) => {
  refineExerciseWriteReplay(block, ctx)
  const sourced = block.payload.items.filter((item) => item.translationSource !== undefined).length
  if (block.payload.surface === 'translation' && sourced === 0) {
    ctx.addIssue({ code: 'custom', path: ['payload', 'items'], message: 'a translation surface needs an item with translationSource' })
  }
  if (block.payload.surface !== 'translation' && sourced > 0) {
    ctx.addIssue({ code: 'custom', path: ['payload', 'surface'], message: 'translationSource requires surface "translation"' })
  }
  if (sourced > 0 && block.blockId.includes(':')) {
    ctx.addIssue({ code: 'custom', path: ['blockId'], message: 'a block with translationSource items cannot use ":" in blockId' })
  }
  block.payload.items.forEach((item, index) => {
    if (item.translationSource !== undefined && item.itemId.includes(':')) {
      ctx.addIssue({ code: 'custom', path: ['payload', 'items', index, 'itemId'], message: 'an item with translationSource cannot use ":" in itemId' })
    }
    if (item.exampleGridLabel !== undefined && item.exampleGridText === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['payload', 'items', index, 'exampleGridLabel'],
        message: 'exampleGridLabel requires exampleGridText',
      })
    }
    if (item.exampleGridText !== undefined) {
      if (block.payload.surface !== 'notebook') {
        ctx.addIssue({
          code: 'custom',
          path: ['payload', 'items', index, 'exampleGridText'],
          message: 'exampleGridText requires surface "notebook"',
        })
      }
      if (item.displayModelInGrid === true) {
        ctx.addIssue({
          code: 'custom',
          path: ['payload', 'items', index, 'exampleGridText'],
          message: 'exampleGridText cannot be combined with displayModelInGrid',
        })
      }
      if (countWongojiPackedRows(item.exampleGridText) > 2) {
        ctx.addIssue({
          code: 'custom',
          path: ['payload', 'items', index, 'exampleGridText'],
          message: 'exampleGridText must fit within 2 wongoji rows (20 cells per row)',
        })
      }
    }
  })
})
