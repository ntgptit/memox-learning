import type { StoryBlock } from '../domain/story-blocks'
import { sentenceAround, sentenceBounds } from '../domain/story-glossary'
import { storyWordOf, type StoryWord } from '../domain/story-words'

export interface ReaderTerm {
  id: string
  blockId: string
  word: string
  written: string
  transcription: string | null
  partOfSpeech: string | null
  meaning: string | null
  sentence: string
  context: { before: string; after: string }
  storyWord: StoryWord | null
}

export interface ChapterTerm {
  term: ReaderTerm
  number: number
}

export function readerTermOf(block: StoryBlock, termId: string): ReaderTerm | null {
  if (block.kind === 'image' || block.kind === 'divider') return null
  const term = block.terms?.find((candidate) => candidate.id === termId)
  if (term === undefined) return null
  const end = term.start + term.length
  const written = block.text.slice(term.start, end)
  const { from, to } = sentenceBounds(block.text, term.start, term.length)
  return {
    id: term.id,
    blockId: block.id,
    word: term.lemma?.trim() || written,
    written,
    transcription: term.transcription,
    partOfSpeech: term.partOfSpeech,
    meaning: term.meaning,
    sentence: sentenceAround(block.text, term.start, term.length),
    context: { before: block.text.slice(from, term.start).trimStart(), after: block.text.slice(end, Math.max(end, to)).trimEnd() },
    storyWord: storyWordOf({ id: term.id, text: block.text, start: term.start, length: term.length, meaning: term.meaning, transcription: term.transcription, lemma: term.lemma }),
  }
}

export function commentableNumbers(blocks: readonly StoryBlock[]): ReadonlyMap<string, number> {
  const numbers = new Map<string, number>()
  for (const block of blocks) {
    if (block.kind === 'text' || block.kind === 'quote') numbers.set(block.id, numbers.size + 1)
  }
  return numbers
}

export function termKeysOf(blocks: readonly StoryBlock[]): ReadonlyMap<string, string> {
  const keys = new Map<string, string>()
  for (const block of blocks) {
    if (block.kind === 'image' || block.kind === 'divider') continue
    for (const term of block.terms ?? []) {
      const word = storyWordOf({ id: term.id, text: block.text, start: term.start, length: term.length, meaning: term.meaning, transcription: term.transcription, lemma: term.lemma })
      if (word !== null) keys.set(term.id, word.key)
    }
  }
  return keys
}

export function chapterTermsOf(blocks: readonly StoryBlock[], numbers: ReadonlyMap<string, number>): ChapterTerm[] {
  const seen = new Set<string>()
  const list: ChapterTerm[] = []
  for (const block of blocks) {
    if (block.kind !== 'text' && block.kind !== 'quote') continue
    for (const raw of [...(block.terms ?? [])].sort((a, b) => a.start - b.start)) {
      const term = readerTermOf(block, raw.id)
      if (term === null || term.storyWord === null || seen.has(term.storyWord.key)) continue
      seen.add(term.storyWord.key)
      list.push({ term, number: numbers.get(block.id) ?? 0 })
    }
  }
  return list
}
