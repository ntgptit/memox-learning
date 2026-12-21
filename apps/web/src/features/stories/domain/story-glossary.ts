export interface GlossaryTerm {
  id: string
  start: number
  length: number
  source: 'manual' | 'deck'
  meaning: string | null
  transcription: string | null
  partOfSpeech: string | null
  lemma: string | null
}

export interface EditorTerm {
  id: string
  start: number
  length: number
  meanings: Readonly<Record<string, string>>
  transcription: string
  partOfSpeechId: number | null
  lemma: string
  note: string
  needsReview: boolean
}

export interface DeckMatch {
  id: string
  start: number
  length: number
  meanings: Readonly<Record<string, string>>
  transcription: string | null
  isDisabled: boolean
}

interface Range {
  start: number
  length: number
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
}

function overlaps(a: Range, b: Range): boolean {
  return a.start < b.start + b.length && b.start < a.start + a.length
}

export function overlapsAny(range: Range, terms: readonly (Range & { id: string })[], exceptId: string | null = null): boolean {
  return terms.some((term) => term.id !== exceptId && overlaps(term, range))
}

export function termsFromValue(value: unknown, textLength: number): GlossaryTerm[] {
  if (!Array.isArray(value)) return []
  const candidates: GlossaryTerm[] = []
  for (const item of value as unknown[]) {
    if (typeof item !== 'object' || item === null) continue
    const row = item as Record<string, unknown>
    const { id, start, length } = row
    if (typeof id !== 'string' || typeof start !== 'number' || typeof length !== 'number') continue
    if (start < 0 || length < 1 || start + length > textLength) continue
    candidates.push({
      id,
      start,
      length,
      source: row.source === 'deck' ? 'deck' : 'manual',
      meaning: text(row.meaning),
      transcription: text(row.transcription),
      partOfSpeech: text(row.part_of_speech),
      lemma: text(row.lemma),
    })
  }
  candidates.sort((a, b) => (a.source === b.source ? a.start - b.start : a.source === 'manual' ? -1 : 1))
  const kept: GlossaryTerm[] = []
  for (const term of candidates) {
    if (!overlapsAny(term, kept)) kept.push(term)
  }
  return kept.sort((a, b) => a.start - b.start)
}

export function shiftTerms(before: string, after: string, terms: readonly EditorTerm[]): EditorTerm[] {
  if (before === after) return [...terms]
  if (after.length === 0) return []
  let prefix = 0
  while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) prefix += 1
  let suffix = 0
  while (suffix < before.length - prefix && suffix < after.length - prefix && before[before.length - 1 - suffix] === after[after.length - 1 - suffix]) {
    suffix += 1
  }
  const changedEnd = before.length - suffix
  const delta = after.length - before.length
  return terms.map((term) => {
    const end = term.start + term.length
    if (end <= prefix) return term
    if (term.start >= changedEnd) return { ...term, start: term.start + delta }
    const start = Math.min(term.start, after.length - 1)
    return { ...term, start, length: Math.max(1, Math.min(term.length, after.length - start)), needsReview: true }
  })
}

export function findOccurrences(text: string, word: string): number[] {
  if (word === '') return []
  const starts: number[] = []
  let from = text.indexOf(word)
  while (from !== -1) {
    starts.push(from)
    from = text.indexOf(word, from + word.length)
  }
  return starts
}

const SENTENCE_END = /[.!?…。！？]/

export function sentenceBounds(text: string, start: number, length: number): { from: number; to: number } {
  let from = start
  while (from > 0 && !SENTENCE_END.test(text[from - 1] as string)) from -= 1
  let to = start + length
  while (to < text.length && !SENTENCE_END.test(text[to] as string)) to += 1
  return { from, to: Math.min(text.length, to + 1) }
}

export function sentenceAround(text: string, start: number, length: number): string {
  const { from, to } = sentenceBounds(text, start, length)
  return text.slice(from, to).trim()
}

export function meaningIn(meanings: Readonly<Record<string, string>>, languageId: number | null): string | null {
  if (languageId === null) return null
  const value = meanings[String(languageId)]?.trim() ?? ''
  return value === '' ? null : value
}

export function filledByLanguage(values: Readonly<Record<string, string>>): Record<string, string> {
  const filled: Record<string, string> = {}
  for (const [languageId, value] of Object.entries(values)) {
    if (value.trim() !== '') filled[languageId] = value.trim()
  }
  return filled
}
