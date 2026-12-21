import { CardRepository, DECK_NAME_MAX_LENGTH, DeckRepository, deckDisplayName, duplicateKey, type Deck } from '@/features/catalogue'
import { selectLanguages } from '@/features/languages'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { normalizeExamText } from '../domain/exam-grading'
import * as sql from './statements'

export const EXAM_VOCAB_DECK_NAME = 'Từ vựng Luyện thi'
export const EXAM_VOCAB_TABLES = ['decks', 'cards', 'card_sides', 'curated_cards', 'curated_decks', 'exams', 'exam_versions', 'languages'] as const
export const EXAM_TERM_LANGUAGE = 'ko'
export const EXAM_MEANING_LANGUAGE = 'vi'

export interface ExamWord {
  term: string
  meaning: string
  example: string | null
}

export interface ExamVocabPair {
  firstLanguageId: number
  secondLanguageId: number
}

export interface ExamVocabList {
  words: ExamWord[]
  pair: ExamVocabPair | null
}

export interface ExamTermLookup {
  term: string
  meaning: string
  found: boolean
}

export interface ExamVocabDeck {
  id: string
  name: string
}

export interface SaveExamTermInput {
  term: string
  meaning: string
  contextSentence?: string | null
  deckId?: string | null
  pair: ExamVocabPair
  deckName?: string
}

export interface SaveExamTermResult {
  status: 'created' | 'already_exists'
  deckId: string
}

interface VocabularyWordRow {
  first_text: string | null
  second_text: string | null
  first_example: string | null
  first_language_id: number
  second_language_id: number
}

const TRAILING_PUNCTUATION = /[.,!?;:"'“”‘’()[\]{}…。、]+$/u
const LEADING_PUNCTUATION = /^[.,!?;:"'“”‘’()[\]{}…。、]+/u

export function normalizeExamTerm(word: string): string {
  return normalizeExamText(word).replace(LEADING_PUNCTUATION, '').replace(TRAILING_PUNCTUATION, '').trim().toLocaleLowerCase()
}

export function lookupExamTerm(word: string, examWords: readonly ExamWord[]): ExamTermLookup {
  const term = normalizeExamTerm(word)
  if (term === '') return { term: word.trim(), meaning: '', found: false }
  const exact = examWords.find((candidate) => normalizeExamTerm(candidate.term) === term)
  const stem = exact ?? examWords.find((candidate) => {
    const known = normalizeExamTerm(candidate.term)
    return known.length > 1 && term.startsWith(known)
  })
  return stem === undefined ? { term: word.trim(), meaning: '', found: false } : { term: stem.term, meaning: stem.meaning, found: true }
}

export async function readExamVocabulary(db: SqlDatabase, versionId: string): Promise<ExamVocabList> {
  const rows = await db.getAll<VocabularyWordRow>(sql.selectExamVocabularyWords.sql, [versionId])
  const first = rows[0]
  return {
    words: rows.flatMap((row) => (row.first_text === null || row.first_text.trim() === '' ? [] : [{ term: row.first_text, meaning: row.second_text ?? '', example: row.first_example }])),
    pair: first === undefined ? await defaultExamVocabPair(db) : { firstLanguageId: Number(first.first_language_id), secondLanguageId: Number(first.second_language_id) },
  }
}

export async function defaultExamVocabPair(db: SqlDatabase): Promise<ExamVocabPair | null> {
  const languages = await db.getAll<{ id: number; code: string }>(selectLanguages.sql)
  const term = languages.find((language) => language.code === EXAM_TERM_LANGUAGE)
  const meaning = languages.find((language) => language.code === EXAM_MEANING_LANGUAGE)
  return term === undefined || meaning === undefined ? null : { firstLanguageId: Number(term.id), secondLanguageId: Number(meaning.id) }
}

function leafDecksOf(decks: readonly Deck[], pair: ExamVocabPair): Deck[] {
  const parents = new Set(decks.map((deck) => deck.parentId).filter((id): id is string => id !== null))
  return decks.filter((deck) => deck.firstLanguageId === pair.firstLanguageId && deck.secondLanguageId === pair.secondLanguageId && !parents.has(deck.id) && !deck.isHidden)
}

export async function readExamVocabDecks(db: SqlDatabase, pair: ExamVocabPair): Promise<ExamVocabDeck[]> {
  return leafDecksOf(await new DeckRepository(db).list(), pair)
    .map((deck) => ({ id: deck.id, name: deckDisplayName(deck) }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

const vocabSaveLocks = new Map<string, Promise<unknown>>()

function serializeVocabSave<T>(userId: string, work: () => Promise<T>): Promise<T> {
  const previous = vocabSaveLocks.get(userId) ?? Promise.resolve()
  const next = previous.catch(() => undefined).then(work)
  vocabSaveLocks.set(userId, next)
  return next.finally(() => {
    if (vocabSaveLocks.get(userId) === next) vocabSaveLocks.delete(userId)
  })
}

export async function saveExamTermToDeck(db: SqlDatabase, userId: string, input: SaveExamTermInput): Promise<SaveExamTermResult> {
  return serializeVocabSave(userId, async () => {
    const term = input.term.trim()
    if (term === '') throw new Error('an empty term is not saved')
    const decks = new DeckRepository(db)
    const cards = new CardRepository(db)
    const defaultName = [...(input.deckName ?? EXAM_VOCAB_DECK_NAME)].slice(0, DECK_NAME_MAX_LENGTH).join('').trim()
    const chosen = input.deckId ?? null
    const matched = chosen === null ? leafDecksOf(await decks.list(), input.pair).find((deck) => deck.parentId === null && deck.firstName === defaultName) : undefined
    const targetDeckId = chosen ?? matched?.id ?? null
    const wanted = duplicateKey(term)
    const existing = targetDeckId === null ? [] : await cards.listByDeck(targetDeckId)
    if (targetDeckId !== null && existing.some((card) => duplicateKey(card.first.text) === wanted)) return { status: 'already_exists', deckId: targetDeckId }
    const example = input.contextSentence?.trim() ?? ''
    const deckId = await db.writeTransaction(async (transaction) => {
      const id = targetDeckId ?? (await decks.createIn(transaction, userId, { firstName: defaultName, secondName: '', firstLanguageId: input.pair.firstLanguageId, secondLanguageId: input.pair.secondLanguageId, parentId: null })).id
      await cards.createManyIn(transaction, userId, [{ deckId: id, first: { text: term, example }, second: { text: input.meaning.trim() || term } }])
      return id
    })
    return { status: 'created', deckId }
  })
}
