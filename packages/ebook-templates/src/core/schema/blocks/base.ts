import { z } from 'zod'

import { ebookAudioCueSchema } from '../audio.ts'
import { mediaAssetIdSchema, scopedIdSchema } from '../ids.ts'

export const BLOCK_REGIONS = ['header', 'main', 'left-col', 'right-col', 'sidebar', 'footer'] as const

export type EbookBlockRegion = (typeof BLOCK_REGIONS)[number]

export const blockRegionSchema = z.enum(BLOCK_REGIONS)

export const blockFrameSchema = z.object({
  frameId: scopedIdSchema,
  kind: z.string().trim().min(1),
  column: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  label: z.string().trim().min(1).optional(),
  continued: z.boolean().optional(),
})

export type EbookBlockFrame = z.infer<typeof blockFrameSchema>

export const blockBaseSchema = z.object({
  blockId: scopedIdSchema,
  region: blockRegionSchema.optional(),
  appearance: z.string().trim().min(1).optional(),
  frame: blockFrameSchema.optional(),
  fallbackText: z.string().trim().min(1).optional(),
})

/** Number the book prints beside the instruction of an exercise, as in `1`; its only question is then left unnumbered. */
export const exerciseNumberSchema = z.string().trim().min(1).max(4).optional()

export const exerciseBaseSchema = blockBaseSchema.extend({
  exerciseNumber: exerciseNumberSchema,
  exerciseVersion: z.number().int().min(1),
})

export const exerciseItemSourceFields = {
  sourceLabel: z.string().trim().min(1).max(8).optional(),
  continuedFrom: z.string().trim().min(1).max(16).optional(),
  materialBlockIds: z.array(scopedIdSchema).min(1).max(6).optional(),
  sourceCitation: z.string().trim().min(1).max(80).optional(),
}

export const flagCodeSchema = z.string().trim().min(2).max(8)

export const vocabEntrySchema = z.object({
  vocabId: scopedIdSchema,
  term: z.string().trim().min(1),
  romanization: z.string().trim().min(1).optional(),
  pronunciation: z.string().trim().min(1).optional(),
  partOfSpeech: z.string().trim().min(1).optional(),
  audioCue: ebookAudioCueSchema.optional(),
  assetId: mediaAssetIdSchema.optional(),
  flagCode: flagCodeSchema.optional(),
  srsEligible: z.boolean().optional(),
})

export const highlightedTermSchema = z.object({
  vocabId: scopedIdSchema,
  term: z.string().trim().min(1),
  startChar: z.number().int().min(0).optional(),
  endChar: z.number().int().min(1).optional(),
})

export const TRANSLATION_PLACEMENTS = ['beside', 'below'] as const

export type EbookTranslationPlacement = (typeof TRANSLATION_PLACEMENTS)[number]

export const BLANK_LABEL_PLACEMENTS = ['blank', 'sentence', 'target'] as const

export type BlankLabelPlacement = (typeof BLANK_LABEL_PLACEMENTS)[number]

export const EXERCISE_PROMPT_PLACEMENTS = ['above', 'inline'] as const

export type ExercisePromptPlacement = (typeof EXERCISE_PROMPT_PLACEMENTS)[number]

export const LINE_BUBBLES = ['speech', 'thought'] as const

export type EbookLineBubble = (typeof LINE_BUBBLES)[number]

export const EXERCISE_GROUP_MEDIA_PLACEMENTS = ['left', 'above'] as const

export type ExerciseGroupMediaPlacement = (typeof EXERCISE_GROUP_MEDIA_PLACEMENTS)[number]

export const BLOCK_FRAME_STYLES = ['dotted'] as const

export type EbookBlockFrameStyle = (typeof BLOCK_FRAME_STYLES)[number]

export const DIAGRAM_LABEL_STYLES = ['plain'] as const

export type EbookDiagramLabelStyle = (typeof DIAGRAM_LABEL_STYLES)[number]

/** Where the translation of a diagram label is printed; a diagram that prints none leaves it out. */
export const DIAGRAM_LABEL_TRANSLATIONS = ['below'] as const

export type EbookDiagramLabelTranslation = (typeof DIAGRAM_LABEL_TRANSLATIONS)[number]

/** Side of the picture when it is printed next to the block that follows it. */
export const PICTURE_SIDES = ['left', 'right'] as const

export type EbookPictureSide = (typeof PICTURE_SIDES)[number]

export const widthPercentSchema = z.number().int().min(20).max(100).optional()

export function refineBubblesFirst(lines: ReadonlyArray<{ bubble?: EbookLineBubble }>, ctx: z.RefinementCtx): void {
  let sentenceSeen = false
  lines.forEach((line, idx) => {
    if (line.bubble === undefined) sentenceSeen = true
    else if (sentenceSeen) {
      ctx.addIssue({ code: 'custom', path: ['lines', idx, 'bubble'], message: 'picture bubbles are read before the sentence, so bubble lines come first' })
    }
  })
}
