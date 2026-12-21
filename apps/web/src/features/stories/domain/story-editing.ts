import type { StoryBlock } from './story-blocks'
import type { EditorBlock } from './story-editor-blocks'
import { filledByLanguage, type EditorTerm } from './story-glossary'
import { parseMarkup } from './story-markup'

export interface StoryLimits {
  maxParagraphChars: number
  maxImages: number
  maxTranslationLanguages: number
}

export const DEFAULT_LIMITS: StoryLimits = { maxParagraphChars: 5000, maxImages: 30, maxTranslationLanguages: 3 }

export const MAX_CAPTION_LENGTH = 300

export type BlockProblem =
  | { code: 'too_many_images'; max: number }
  | { code: 'empty_text'; blockId: string }
  | { code: 'text_too_long'; blockId: string; max: number }
  | { code: 'translation_too_long'; blockId: string; languageId: number; max: number }
  | { code: 'term_without_meaning'; blockId: string; termId: string }
  | { code: 'caption_too_long'; blockId: string; max: number }
  | { code: 'mark_outside_text'; blockId: string }
  | { code: 'duplicate_id'; blockId: string }

export function blockProblems(blocks: readonly StoryBlock[], limits: StoryLimits = DEFAULT_LIMITS): BlockProblem[] {
  const problems: BlockProblem[] = []
  const images = blocks.filter((block) => block.kind === 'image').length
  if (images > limits.maxImages) problems.push({ code: 'too_many_images', max: limits.maxImages })
  const seen = new Set<string>()
  for (const block of blocks) {
    if (seen.has(block.id)) problems.push({ code: 'duplicate_id', blockId: block.id })
    seen.add(block.id)
    if (block.kind === 'image' && (block.caption ?? '').trim().length > MAX_CAPTION_LENGTH) {
      problems.push({ code: 'caption_too_long', blockId: block.id, max: MAX_CAPTION_LENGTH })
    }
    if (block.kind !== 'text' && block.kind !== 'heading' && block.kind !== 'quote') continue
    if (block.text.trim() === '') problems.push({ code: 'empty_text', blockId: block.id })
    if (block.text.length > limits.maxParagraphChars) problems.push({ code: 'text_too_long', blockId: block.id, max: limits.maxParagraphChars })
    if (block.marks.some((mark) => mark.start < 0 || mark.length < 1 || mark.start + mark.length > block.text.length)) {
      problems.push({ code: 'mark_outside_text', blockId: block.id })
    }
  }
  return problems
}

export function languageProblems(blocks: readonly EditorBlock[], limits: StoryLimits = DEFAULT_LIMITS): BlockProblem[] {
  const problems: BlockProblem[] = []
  for (const block of blocks) {
    if (block.kind === 'image' || block.kind === 'divider') continue
    for (const [languageId, translation] of Object.entries(block.translations)) {
      if (translation.trim().length > limits.maxParagraphChars) problems.push({ code: 'translation_too_long', blockId: block.id, languageId: Number(languageId), max: limits.maxParagraphChars })
    }
    for (const term of block.terms) {
      if (Object.keys(filledByLanguage(term.meanings)).length === 0) problems.push({ code: 'term_without_meaning', blockId: block.id, termId: term.id })
    }
  }
  return problems
}

function termPayload(term: EditorTerm): Record<string, unknown> {
  const optional = (value: string) => (value.trim() === '' ? null : value.trim())
  return {
    id: term.id,
    start: term.start,
    length: term.length,
    meanings: filledByLanguage(term.meanings),
    transcription: optional(term.transcription),
    part_of_speech_id: term.partOfSpeechId,
    lemma: optional(term.lemma),
    note: optional(term.note),
    needs_review: term.needsReview,
  }
}

export function blocksToPayload(blocks: readonly EditorBlock[]): Record<string, unknown>[] {
  const payload: Record<string, unknown>[] = []
  for (const block of blocks) {
    if (block.kind === 'divider') {
      payload.push({ id: block.id, kind: 'divider' })
      continue
    }
    if (block.kind === 'image') {
      if (block.assetId === null) continue
      const caption = block.caption.trim()
      payload.push({ id: block.id, kind: 'image', asset_id: block.assetId, caption: caption === '' ? null : caption })
      continue
    }
    const { text, marks } = parseMarkup(block.markup)
    payload.push({ id: block.id, kind: block.kind, text, marks, translations: filledByLanguage(block.translations), terms: block.terms.map(termPayload) })
  }
  return payload
}

export type StoryStatus = 'draft' | 'published' | 'hidden'

export function hasUnpublishedChapters(counts: { chapterCount: number; publishedChapterCount: number }): boolean {
  return counts.publishedChapterCount < counts.chapterCount
}

export function unpublishedChapterCount(stories: readonly { chapterCount: number; publishedChapterCount: number }[]): number {
  return stories.reduce((sum, story) => sum + Math.max(0, story.chapterCount - story.publishedChapterCount), 0)
}

export function allowedStatuses(current: StoryStatus, everPublished: boolean): StoryStatus[] {
  const all: StoryStatus[] = everPublished ? ['published', 'hidden'] : ['draft', 'published', 'hidden']
  return all.filter((status) => status !== current)
}
