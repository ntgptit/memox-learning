import { z } from 'zod'

import { artifactCardBlockSchema } from './artifact-card.ts'
import { chartBlockSchema } from './chart-block.ts'
import { cueTableBlockSchema } from './cue-table.ts'
import { customBlockSchema } from './custom-block.ts'
import { exerciseChoiceBlockSchema } from './exercise-choice.ts'
import { exerciseFillBlockSchema } from './exercise-fill.ts'
import { exerciseMatchBlockSchema } from './exercise-match.ts'
import { exerciseOrderBlockSchema } from './exercise-order.ts'
import { exerciseSetBlockSchema } from './exercise-set.ts'
import { exerciseTableBlockSchema } from './exercise-table.ts'
import { exerciseWriteBlockSchema } from './exercise-write.ts'
import { hangeulStrokeTableBlockSchema } from './hangeul-stroke-table.ts'
import { illustrationBlockSchema, illustrationGalleryBlockSchema, labeledDiagramBlockSchema } from './media.ts'
import { dialogueBlockSchema, exampleBoxBlockSchema, grammarBoxBlockSchema, readingPassageBlockSchema } from './passages.ts'
import { speakingDrillBlockSchema } from './speaking-drill.ts'
import { dividerBlockSchema, pageNoteBlockSchema, sectionHeadingBlockSchema } from './structure.ts'
import { glossaryBoxBlockSchema, vocabGridBlockSchema, vocabStripBlockSchema } from './vocab.ts'

export const ebookBlockSchema = z.discriminatedUnion('kind', [
  sectionHeadingBlockSchema,
  pageNoteBlockSchema,
  dividerBlockSchema,
  vocabGridBlockSchema,
  vocabStripBlockSchema,
  glossaryBoxBlockSchema,
  dialogueBlockSchema,
  readingPassageBlockSchema,
  grammarBoxBlockSchema,
  exampleBoxBlockSchema,
  cueTableBlockSchema,
  hangeulStrokeTableBlockSchema,
  exerciseFillBlockSchema,
  exerciseChoiceBlockSchema,
  exerciseMatchBlockSchema,
  exerciseOrderBlockSchema,
  exerciseWriteBlockSchema,
  exerciseTableBlockSchema,
  exerciseSetBlockSchema,
  speakingDrillBlockSchema,
  artifactCardBlockSchema,
  illustrationBlockSchema,
  illustrationGalleryBlockSchema,
  labeledDiagramBlockSchema,
  chartBlockSchema,
  customBlockSchema,
])

export type EbookBlock = z.infer<typeof ebookBlockSchema>

export type EbookBlockKind = EbookBlock['kind']

export const EXERCISE_BLOCK_KINDS = [
  'exercise-fill',
  'exercise-choice',
  'exercise-match',
  'exercise-order',
  'exercise-write',
  'exercise-table',
  'exercise-set',
] as const

export type EbookExerciseBlockKind = (typeof EXERCISE_BLOCK_KINDS)[number]

export type EbookExerciseBlock = Extract<EbookBlock, { kind: EbookExerciseBlockKind }>

export type EbookContentBlock = Exclude<EbookBlock, { kind: EbookExerciseBlockKind }>

export type EbookExerciseSetBlock = Extract<EbookBlock, { kind: 'exercise-set' }>

export type EbookExerciseSetPartBlock = Exclude<EbookExerciseBlock, { kind: 'exercise-set' }>

export function exerciseSetPartBlocks(block: EbookExerciseSetBlock): EbookExerciseSetPartBlock[] {
  return block.payload.parts.map(
    (part) => ({ kind: part.kind, blockId: block.blockId, exerciseVersion: block.exerciseVersion, payload: part.payload }) as EbookExerciseSetPartBlock,
  )
}

export function assertNever(value: never, context = 'value'): never {
  throw new Error(`Unhandled ${context}: ${JSON.stringify(value)}`)
}

const EXERCISE_KIND_FLAGS: Readonly<Record<EbookBlockKind, boolean>> = {
  'section-heading': false,
  'page-note': false,
  divider: false,
  'vocab-grid': false,
  'vocab-strip': false,
  'glossary-box': false,
  dialogue: false,
  'reading-passage': false,
  'grammar-box': false,
  'example-box': false,
  'cue-table': false,
  'hangeul-stroke-table': false,
  'exercise-fill': true,
  'exercise-choice': true,
  'exercise-match': true,
  'exercise-order': true,
  'exercise-write': true,
  'exercise-table': true,
  'exercise-set': true,
  'speaking-drill': false,
  'artifact-card': false,
  illustration: false,
  'illustration-gallery': false,
  'labeled-diagram': false,
  chart: false,
  custom: false,
}

export function isExerciseBlock(block: EbookBlock): block is EbookExerciseBlock {
  return EXERCISE_KIND_FLAGS[block.kind]
}

export const CORE_BLOCK_KINDS: readonly EbookBlockKind[] = [
  'section-heading',
  'page-note',
  'divider',
  'vocab-grid',
  'vocab-strip',
  'glossary-box',
  'dialogue',
  'reading-passage',
  'grammar-box',
  'example-box',
  'cue-table',
  'hangeul-stroke-table',
  'exercise-fill',
  'exercise-choice',
  'exercise-match',
  'exercise-order',
  'exercise-write',
  'exercise-table',
  'exercise-set',
  'speaking-drill',
  'artifact-card',
  'illustration',
  'illustration-gallery',
  'labeled-diagram',
  'chart',
  'custom',
] as const

const CORE_BLOCK_KIND_SET: ReadonlySet<string> = new Set(CORE_BLOCK_KINDS)

export function isKnownEbookBlockKind(kind: string): kind is EbookBlockKind {
  return CORE_BLOCK_KIND_SET.has(kind)
}
