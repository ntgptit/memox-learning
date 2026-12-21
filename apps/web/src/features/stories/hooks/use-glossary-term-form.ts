import { useState } from 'react'

import { newId } from '@/shared/lib/ids'

import { filledByLanguage, findOccurrences, overlapsAny, type EditorTerm } from '../domain/story-glossary'
import type { EditorLanguage } from '../domain/story-languages'

export const TERM_MEANING_MAX = 500
export const TERM_SHORT_MAX = 200
export const TERM_NOTE_MAX = 500
const CONTEXT_CHARS = 18

export type TermProblem = 'not_found' | 'overlap' | null

export interface GlossaryTermFormInput {
  languages: readonly EditorLanguage[]
  text: string
  terms: readonly EditorTerm[]
  editing: EditorTerm | null
  onSubmit: (term: EditorTerm) => void
}

function initialOccurrence(text: string, editing: EditorTerm | null): { word: string; occurrence: number } {
  if (editing === null) return { word: '', occurrence: 0 }
  const word = text.slice(editing.start, editing.start + editing.length)
  return { word, occurrence: Math.max(0, findOccurrences(text, word).indexOf(editing.start)) }
}

export function useGlossaryTermForm({ languages, text, terms, editing, onSubmit }: GlossaryTermFormInput) {
  const start = initialOccurrence(text, editing)
  const [word, setWord] = useState(start.word)
  const [occurrence, setOccurrence] = useState(start.occurrence)
  const [meanings, setMeanings] = useState<Readonly<Record<string, string>>>(editing?.meanings ?? {})
  const [transcription, setTranscription] = useState(editing?.transcription ?? '')
  const [partOfSpeechId, setPartOfSpeechId] = useState<number | null>(editing?.partOfSpeechId ?? null)
  const [lemma, setLemma] = useState(editing?.lemma ?? '')
  const [note, setNote] = useState(editing?.note ?? '')

  const target = word.trim()
  const starts = findOccurrences(text, target)
  const at = starts[Math.min(occurrence, starts.length - 1)] ?? null
  let problem: TermProblem = null
  if (target !== '' && at === null) problem = 'not_found'
  if (at !== null && overlapsAny({ start: at, length: target.length }, terms, editing?.id ?? null)) problem = 'overlap'
  const canSubmit = at !== null && problem === null && Object.keys(filledByLanguage(meanings)).length > 0
  const putMeaning = (languageId: number, value: string) => setMeanings((current) => ({ ...current, [String(languageId)]: value.slice(0, TERM_MEANING_MAX) }))

  return {
    word,
    setWord: (next: string) => {
      setWord(next.slice(0, TERM_SHORT_MAX))
      setOccurrence(0)
    },
    occurrence,
    setOccurrence,
    occurrences: starts.length < 2 ? [] : starts.map((position) => text.slice(Math.max(0, position - CONTEXT_CHARS), position + target.length + CONTEXT_CHARS).trim()),
    languages,
    meanings,
    setMeaning: putMeaning,
    transcription,
    setTranscription: (next: string) => setTranscription(next.slice(0, TERM_SHORT_MAX)),
    partOfSpeechId,
    setPartOfSpeechId,
    lemma,
    setLemma: (next: string) => setLemma(next.slice(0, TERM_SHORT_MAX)),
    note,
    setNote: (next: string) => setNote(next.slice(0, TERM_NOTE_MAX)),
    takeCard: (card: { front: string; meaning: string; transcription: string | null; partOfSpeechId: number | null; languageId: number }) => {
      putMeaning(card.languageId, card.meaning)
      setTranscription((card.transcription ?? '').slice(0, TERM_SHORT_MAX))
      setPartOfSpeechId(card.partOfSpeechId)
      setLemma(card.front.trim() === target ? '' : card.front.slice(0, TERM_SHORT_MAX))
    },
    problem,
    canSubmit,
    isEditing: editing !== null,
    submit: () => {
      if (!canSubmit || at === null) return false
      onSubmit({ id: editing?.id ?? newId(), start: at, length: target.length, meanings: filledByLanguage(meanings), transcription, partOfSpeechId, lemma, note, needsReview: false })
      return true
    },
  }
}

export type GlossaryTermForm = ReturnType<typeof useGlossaryTermForm>
