import type { BilingualParts } from '../explanation/lang-attrs.ts'
import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import {
  exerciseBlockItems,
  exerciseFillSegmentAnswerId,
  isExerciseFillContextItem,
  translationKey,
  type EbookExerciseBlock,
  type ExerciseFillLine,
  type ExerciseFillSegment,
} from '../schema/index.ts'
import { bilingualText, resolveTranslation } from './translation-text.ts'

type SingleExerciseBlock = Exclude<EbookExerciseBlock, { kind: 'exercise-set' }>
interface FillSentence {
  readonly itemId: string
  readonly isContext?: boolean
  readonly segments?: readonly ExerciseFillSegment[]
  readonly lines?: readonly ExerciseFillLine[]
  readonly promptBefore?: string
  readonly promptAfter?: string
}

/** A gap written in a translation, set apart from the words, as in "The fare is … won." An ellipsis after a word is speech, not a gap. */
const TRANSLATED_GAP_RE = /(?:^|[\s(“"])(?:…|\.{3}|_{3,})|\{\{blank/g

/** Ids of the answers a sentence asks for; an open blank without a sample has no answer to tell. */
function askedAnswerIds(item: FillSentence): readonly string[] {
  if (isExerciseFillContextItem(item)) return []
  if (item.segments === undefined) return [item.itemId]
  return item.segments.flatMap((segment) => {
    if (segment.kind === 'text' || segment.given === true) return []
    if (segment.kind === 'blank' && segment.open === true && segment.sampleAnswer === undefined) return []
    return exerciseFillSegmentAnswerId(segment) ?? []
  })
}

function mayTellAnswer(item: FillSentence, translation: string, isLocked: (answerId: string) => boolean): boolean {
  const asked = askedAnswerIds(item)
  const gaps = translation.match(TRANSLATED_GAP_RE)?.length ?? 0
  return gaps < asked.length && !asked.every(isLocked)
}

function printedText(segments: readonly ExerciseFillSegment[]): string | undefined {
  return segments.map((segment) => (segment.kind === 'text' ? segment.text : '')).join('') || undefined
}

/** A line that is one blank has only a gap for its translation, which says nothing. */
const WORD_RE = /[\p{L}\p{N}]/u

export function fillLineTranslation(host: EbookRuntimeHost, line: ExerciseFillLine): string | undefined {
  const translation = resolveTranslation(host, translationKey.line(line.lineId), printedText(line.segments))
  return translation !== undefined && WORD_RE.test(translation) ? translation : undefined
}

/** Translation of a sentence the learner completes. Only a kit that asks for it shows one. */
export function fillSentenceTranslation(
  host: EbookRuntimeHost,
  item: FillSentence,
  isLocked: (answerId: string) => boolean,
): string | undefined {
  const policy = host.translationPolicy?.fillSentences
  if (policy === undefined || item.lines !== undefined) return undefined
  if (policy === 'below') {
    return item.segments === undefined ? undefined : resolveTranslation(host, translationKey.item(item.itemId), printedText(item.segments))
  }
  const printed = item.segments === undefined ? [item.promptBefore, item.promptAfter].filter(Boolean).join(' ') || undefined : printedText(item.segments)
  const translation = resolveTranslation(host, translationKey.item(item.itemId), printed)
  return translation === undefined || mayTellAnswer(item, translation, isLocked) ? undefined : translation
}

/** The instruction of a block with its translation. */
export function blockPromptPartsOf(host: EbookRuntimeHost, block: SingleExerciseBlock): BilingualParts {
  return bilingualText(host, block.payload.prompt, translationKey.prompt(block.blockId))
}

/** A printed question with its translation. */
export function itemPromptParts(host: EbookRuntimeHost, block: SingleExerciseBlock, itemId: string, prompt: string | undefined): BilingualParts {
  return bilingualText(host, prompt, itemPromptKey(host, block, itemId, prompt))
}

/** Key of the translation of a printed question. A chapter may carry it under the item itself; in a fill exercise that key is the sentence. */
function itemPromptKey(host: EbookRuntimeHost, block: SingleExerciseBlock, itemId: string, prompt: string | undefined): string {
  const own = translationKey.itemPrompt(block.blockId, itemId)
  const shared = translationKey.item(itemId)
  const usesShared =
    prompt !== undefined && block.kind !== 'exercise-fill' && host.translations[own] === undefined && host.explanationLanguages?.has(own) !== true && host.translations[shared] !== undefined
  return usesShared ? shared : own
}

/** Every translation the views of an exercise draw while translations are on, in the order of the book. */
function shownTranslations(block: SingleExerciseBlock, host: EbookRuntimeHost): readonly (string | undefined)[] {
  const promptOf = (itemId: string, prompt: string | undefined) =>
    prompt === undefined ? undefined : resolveTranslation(host, itemPromptKey(host, block, itemId, prompt), prompt)
  const { prompt } = block.payload
  const shown = [prompt === undefined ? undefined : resolveTranslation(host, translationKey.prompt(block.blockId), prompt)]
  if (block.kind === 'exercise-fill') {
    for (const item of exerciseBlockItems(block.payload)) {
      shown.push(promptOf(item.itemId, item.prompt), fillSentenceTranslation(host, item, () => true))
      for (const line of item.lines ?? []) shown.push(fillLineTranslation(host, line))
    }
    for (const group of block.payload.groups ?? []) {
      if (group.prompt) shown.push(resolveTranslation(host, translationKey.groupPrompt(block.blockId, group.groupId), group.prompt))
    }
  } else if (block.kind === 'exercise-choice') {
    for (const item of exerciseBlockItems(block.payload)) {
      shown.push(promptOf(item.itemId, item.prompt))
      for (const line of item.lines ?? []) shown.push(resolveTranslation(host, translationKey.line(line.lineId), line.text))
    }
  } else if (block.kind === 'exercise-write' || block.kind === 'exercise-order') {
    for (const item of exerciseBlockItems(block.payload)) shown.push(promptOf(item.itemId, item.prompt))
  }
  return shown
}

export function hasShownTranslation(block: SingleExerciseBlock, host: EbookRuntimeHost): boolean {
  return shownTranslations(block, { ...host, showTranslation: true }).some((text) => text !== undefined && text.trim().length > 0)
}
