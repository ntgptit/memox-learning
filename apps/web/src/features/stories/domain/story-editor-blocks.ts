import type { BlockKind, StoryBlock } from './story-blocks'
import { meaningIn, overlapsAny, shiftTerms, type DeckMatch, type EditorTerm, type GlossaryTerm } from './story-glossary'
import { parseMarkup, toMarkup } from './story-markup'

export type TextKind = 'text' | 'heading' | 'quote'

export type EditorBlock =
  | { id: string; kind: TextKind; markup: string; translations: Readonly<Record<string, string>>; terms: EditorTerm[] }
  | { id: string; kind: 'image'; assetId: string | null; caption: string }
  | { id: string; kind: 'divider' }

export const BLOCK_KINDS: readonly BlockKind[] = ['text', 'heading', 'quote', 'image', 'divider']

export type TextEditorBlock = Extract<EditorBlock, { kind: TextKind }>

export function toEditorBlocks(
  blocks: readonly StoryBlock[],
  termsOf: Readonly<Record<string, readonly EditorTerm[]>> = {},
  translationsOf: Readonly<Record<string, Readonly<Record<string, string>>>> = {},
): EditorBlock[] {
  return blocks.map((block): EditorBlock => {
    if (block.kind === 'image') return { id: block.id, kind: 'image', assetId: block.assetId, caption: block.caption ?? '' }
    if (block.kind === 'divider') return { id: block.id, kind: 'divider' }
    return { id: block.id, kind: block.kind, markup: toMarkup(block.text, block.marks), translations: { ...(translationsOf[block.id] ?? {}) }, terms: [...(termsOf[block.id] ?? [])] }
  })
}

function previewTerms(terms: readonly EditorTerm[], languageId: number | null): GlossaryTerm[] {
  const shown: GlossaryTerm[] = []
  for (const term of terms) {
    const meaning = meaningIn(term.meanings, languageId)
    if (term.needsReview || meaning === null) continue
    const optional = (value: string) => (value.trim() === '' ? null : value.trim())
    shown.push({ id: term.id, start: term.start, length: term.length, source: 'manual', meaning, transcription: optional(term.transcription), partOfSpeech: null, lemma: optional(term.lemma) })
  }
  return shown
}

export function withMarkup(block: TextEditorBlock, markup: string): TextEditorBlock {
  const terms = shiftTerms(parseMarkup(block.markup).text, parseMarkup(markup).text, block.terms)
  return { ...block, markup, terms }
}

export function editorTermsOf(blocks: readonly EditorBlock[]): Record<string, EditorTerm[]> {
  const result: Record<string, EditorTerm[]> = {}
  for (const block of blocks) {
    if (block.kind === 'image' || block.kind === 'divider') continue
    if (block.terms.length > 0) result[block.id] = block.terms
  }
  return result
}

export function fromEditorBlocks(blocks: readonly EditorBlock[], languageId: number | null): StoryBlock[] {
  const result: StoryBlock[] = []
  for (const block of blocks) {
    if (block.kind === 'divider') {
      result.push({ id: block.id, kind: 'divider' })
      continue
    }
    if (block.kind === 'image') {
      if (block.assetId === null) continue
      const caption = block.caption.trim()
      result.push({ id: block.id, kind: 'image', assetId: block.assetId, caption: caption === '' ? null : caption })
      continue
    }
    const { text, marks } = parseMarkup(block.markup)
    const translation = meaningIn(block.translations, languageId)
    const terms = previewTerms(block.terms, languageId)
    result.push({ id: block.id, kind: block.kind, text, marks, ...(translation === null ? {} : { translation }), ...(terms.length === 0 ? {} : { terms }) })
  }
  return result
}

export function withDeckMatches(preview: readonly StoryBlock[], matchesOf: (blockId: string) => readonly DeckMatch[], languageId: number | null): StoryBlock[] {
  return preview.map((block) => {
    if (block.kind === 'image' || block.kind === 'divider') return block
    const manual = block.terms ?? []
    const added: GlossaryTerm[] = []
    for (const match of matchesOf(block.id)) {
      const meaning = meaningIn(match.meanings, languageId)
      if (match.isDisabled || meaning === null || overlapsAny(match, manual)) continue
      added.push({ id: match.id, start: match.start, length: match.length, source: 'deck', meaning, transcription: match.transcription, partOfSpeech: null, lemma: null })
    }
    if (added.length === 0) return block
    return { ...block, terms: [...manual, ...added].sort((a, b) => a.start - b.start) }
  })
}

export function newBlock(kind: BlockKind, id: string): EditorBlock {
  if (kind === 'image') return { id, kind: 'image', assetId: null, caption: '' }
  if (kind === 'divider') return { id, kind: 'divider' }
  return { id, kind, markup: '', translations: {}, terms: [] }
}

export function changeKind(block: EditorBlock, kind: BlockKind): EditorBlock {
  if (block.kind === kind) return block
  const textual = block.kind === 'text' || block.kind === 'heading' || block.kind === 'quote'
  if (textual && (kind === 'text' || kind === 'heading' || kind === 'quote')) return { id: block.id, kind, markup: block.markup, translations: block.translations, terms: block.terms }
  return newBlock(kind, block.id)
}

function holdsText(block: TextEditorBlock): boolean {
  return parseMarkup(block.markup).text.trim() !== '' || Object.values(block.translations).some((value) => value.trim() !== '') || block.terms.length > 0
}

export function kindChangeDrops(block: EditorBlock, kind: BlockKind): boolean {
  if (block.kind === kind || block.kind === 'divider') return false
  if (block.kind === 'image') return block.assetId !== null || block.caption.trim() !== ''
  if (kind === 'text' || kind === 'heading' || kind === 'quote') return false
  return holdsText(block)
}

export function moveBlock<T>(list: readonly T[], index: number, delta: number): T[] {
  const target = index + delta
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) return [...list]
  const next = [...list]
  const [moved] = next.splice(index, 1)
  if (moved === undefined) return [...list]
  next.splice(target, 0, moved)
  return next
}

export function imageAssetIds(blocks: readonly EditorBlock[]): string[] {
  const ids: string[] = []
  for (const block of blocks) {
    if (block.kind === 'image' && block.assetId !== null && !ids.includes(block.assetId)) ids.push(block.assetId)
  }
  return ids
}

export function translationProgress(blocks: readonly EditorBlock[], languageId: number): { translated: number; total: number } {
  let translated = 0
  let total = 0
  for (const block of blocks) {
    if (block.kind === 'image' || block.kind === 'divider') continue
    total += 1
    if (meaningIn(block.translations, languageId) !== null) translated += 1
  }
  return { translated, total }
}
