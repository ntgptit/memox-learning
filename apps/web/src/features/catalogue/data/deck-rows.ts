import { isIllustrationKey } from '@/shared/lib/illustration-key'
import { isSrsBoxPosition, SRS_NEW_POSITION, type CardSrsState } from '@/features/srs'

import type { NormalizedDeckDraft } from '../domain/deck-draft'
import type { DeckSummary } from '../domain/deck-summary'

export interface Deck extends NormalizedDeckDraft {
  id: string
  isHidden: boolean
  createdAt: string
  updatedAt: string
}

export interface DeckWithSummary extends Deck {
  summary: DeckSummary
  coverText: string | null
}

export interface DeckRow {
  id: string
  parent_id: string | null
  first_language_id: number
  second_language_id: number
  first_name: string
  second_name: string
  author: string | null
  place: string | null
  note: string | null
  link: string | null
  is_hidden: number
  illustration_key: number | null
  created_at: string
  updated_at: string
}

export interface CardStateRow {
  card_id: string
  deck_id: string
  progress_id: string | null
  is_excluded: number | null
  last_answered_at: string | null
  position: number | null
  review_interval_ms: number | null
  progress_percent: number | null
  created_at: string
}

export function toDeck(row: DeckRow): Deck {
  return {
    id: row.id,
    parentId: row.parent_id,
    firstLanguageId: row.first_language_id,
    secondLanguageId: row.second_language_id,
    firstName: row.first_name,
    secondName: row.second_name,
    author: row.author,
    place: row.place,
    note: row.note,
    link: row.link,
    illustrationKey: isIllustrationKey(row.illustration_key) ? row.illustration_key : null,
    isHidden: row.is_hidden === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function toCardState(row: CardStateRow): CardSrsState {
  if (row.progress_id === null) return { isExcluded: false, boxPosition: SRS_NEW_POSITION, reviewIntervalMs: 0, progressPercent: 0, lastAnsweredAt: row.created_at }
  const position = row.position !== null && isSrsBoxPosition(row.position) ? row.position : null
  return {
    isExcluded: row.is_excluded === 1,
    boxPosition: position,
    reviewIntervalMs: row.review_interval_ms ?? 0,
    progressPercent: row.progress_percent ?? 0,
    lastAnsweredAt: row.last_answered_at ?? row.created_at,
  }
}

export function emptySummary(): DeckSummary {
  return { cardCount: 0, newCount: 0, dueCount: 0, learnedCount: 0, progressPercent: 0, subDeckCount: 0, learningCount: 0, playableCount: 0, earlyLearningCount: 0, lateLearningCount: 0, coverCardId: null }
}
