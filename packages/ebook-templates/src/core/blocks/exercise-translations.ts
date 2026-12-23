import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { exerciseBlockItems, translationKey, type EbookExerciseBlock, type ExerciseFillLine, type ExerciseFillSegment } from '../schema/index.ts'
import { resolveTranslation } from './translation-text.ts'

type SingleExerciseBlock = Exclude<EbookExerciseBlock, { kind: 'exercise-set' }>
interface FillSentence {
  readonly itemId: string
  readonly segments?: readonly ExerciseFillSegment[]
}

function printedText(segments: readonly ExerciseFillSegment[]): string | undefined {
  return segments.map((segment) => (segment.kind === 'text' ? segment.text : '')).join('') || undefined
}

export function fillLineTranslation(host: EbookRuntimeHost, line: ExerciseFillLine): string | undefined {
  return resolveTranslation(host, translationKey.line(line.lineId), printedText(line.segments))
}

/** Translation of a sentence printed as segments. Only a kit that asks for it shows one. */
export function fillSentenceTranslation(host: EbookRuntimeHost, item: FillSentence): string | undefined {
  if (host.translationPolicy?.fillSentences !== 'below' || item.segments === undefined) return undefined
  return resolveTranslation(host, translationKey.item(item.itemId), printedText(item.segments))
}

/** Every translation the views of an exercise draw while translations are on, in the order of the book. */
function shownTranslations(block: SingleExerciseBlock, host: EbookRuntimeHost): readonly (string | undefined)[] {
  const promptOf = (itemId: string, prompt: string | undefined) =>
    prompt === undefined ? undefined : resolveTranslation(host, translationKey.itemPrompt(block.blockId, itemId), prompt)
  const { prompt } = block.payload
  const shown = [prompt === undefined ? undefined : resolveTranslation(host, translationKey.prompt(block.blockId), prompt)]
  if (block.kind === 'exercise-fill') {
    for (const item of exerciseBlockItems(block.payload)) {
      shown.push(promptOf(item.itemId, item.prompt), fillSentenceTranslation(host, item))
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
