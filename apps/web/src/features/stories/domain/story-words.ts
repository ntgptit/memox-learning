import { sentenceAround } from './story-glossary'

export interface StoryWord {
  key: string
  front: string
  meaning: string
  transcription: string | null
  sentence: string
}

export interface StoryTermText {
  id: string
  text: string
  start: number
  length: number
  meaning: string | null
  transcription: string | null
  lemma: string | null
}

export function wordKey(front: string): string {
  return front.normalize('NFC').trim().toLocaleLowerCase()
}

function filled(value: string | null): string | null {
  const trimmed = value?.trim() ?? ''
  return trimmed === '' ? null : trimmed
}

export function storyWordOf(term: StoryTermText): StoryWord | null {
  const meaning = filled(term.meaning)
  if (meaning === null || term.start < 0 || term.length < 1 || term.start + term.length > term.text.length) return null
  const front = filled(term.lemma) ?? term.text.slice(term.start, term.start + term.length).trim()
  if (front === '') return null
  return {
    key: wordKey(front),
    front,
    meaning,
    transcription: filled(term.transcription),
    sentence: sentenceAround(term.text, term.start, term.length),
  }
}

export function storyWordsOf(terms: readonly StoryTermText[]): StoryWord[] {
  const seen = new Set<string>()
  const words: StoryWord[] = []
  for (const term of terms) {
    const word = storyWordOf(term)
    if (word === null || seen.has(word.key)) continue
    seen.add(word.key)
    words.push(word)
  }
  return words
}

export function splitDuplicates(words: readonly StoryWord[], existingFronts: readonly string[]): { fresh: StoryWord[]; duplicates: string[] } {
  const taken = new Set(existingFronts.map(wordKey))
  const fresh: StoryWord[] = []
  const duplicates: string[] = []
  for (const word of words) {
    if (taken.has(word.key)) {
      duplicates.push(word.front)
      continue
    }
    taken.add(word.key)
    fresh.push(word)
  }
  return { fresh, duplicates }
}

export interface WordPair {
  firstLanguageId: number
  secondLanguageId: number
}

export function wordPairOf(story: { isLearnable: boolean; textLanguageId: number }, reading: { id: number } | null): WordPair | null {
  if (!story.isLearnable || reading === null) return null
  return { firstLanguageId: story.textLanguageId, secondLanguageId: reading.id }
}
