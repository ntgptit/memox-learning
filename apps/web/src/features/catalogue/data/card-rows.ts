import { isSrsBoxPosition, type SrsBoxPosition } from '@/features/srs'
import type { SqlExecutor } from '@/shared/lib/sql-database'

import type { CardSideName, NormalizedCardSide } from '../domain/card-draft'
import { jsonIds } from '@/infrastructure/powersync/sql-statement'
import { selectSideGendersOfCards, selectSidesOfCards } from './card-statements'

export interface CardSide extends NormalizedCardSide {
  id: string
}

export interface CardWithSides {
  id: string
  deckId: string
  partOfSpeechId: number | null
  first: CardSide
  second: CardSide
  boxPosition: SrsBoxPosition | null
  isExcluded: boolean
  isUnboxed: boolean
  lastAnsweredAt: string | null
  reviewIntervalMs: number | null
  createdAt: string
  updatedAt: string
}

export interface CardRow {
  id: string
  deck_id: string
  part_of_speech_id: number | null
  created_at: string
  updated_at: string
  position: number | null
  is_excluded: number | null
  progress_id: string | null
  last_answered_at: string | null
  review_interval_ms: number | null
}

export interface SideRow {
  id: string
  card_id: string
  side: CardSideName
  text: string
  transcription: string | null
  example: string | null
  note: string | null
}

export async function withSides(database: SqlExecutor, cards: readonly CardRow[]): Promise<CardWithSides[]> {
  if (cards.length === 0) return []
  const ids = jsonIds(cards.map((card) => card.id))
  const sides = await database.getAll<SideRow>(selectSidesOfCards.sql, [ids])
  const genders = await database.getAll<{ card_side_id: string; gender_id: number }>(selectSideGendersOfCards.sql, [ids])
  const gendersBySide = new Map<string, number[]>()
  for (const row of genders) gendersBySide.set(row.card_side_id, [...(gendersBySide.get(row.card_side_id) ?? []), Number(row.gender_id)])
  const toSide = (row: SideRow | undefined): CardSide => ({
    id: row?.id ?? '',
    text: row?.text ?? '',
    transcription: row?.transcription ?? null,
    example: row?.example ?? null,
    note: row?.note ?? null,
    genderIds: (row === undefined ? [] : (gendersBySide.get(row.id) ?? [])).sort((a, b) => a - b),
  })
  const sidesByCard = new Map<string, SideRow[]>()
  for (const side of sides) sidesByCard.set(side.card_id, [...(sidesByCard.get(side.card_id) ?? []), side])
  return cards.map((card) => {
    const own = sidesByCard.get(card.id) ?? []
    const position = card.position !== null && isSrsBoxPosition(Number(card.position)) ? (Number(card.position) as SrsBoxPosition) : null
    return {
      id: card.id,
      deckId: card.deck_id,
      partOfSpeechId: card.part_of_speech_id,
      first: toSide(own.find((side) => side.side === 'first')),
      second: toSide(own.find((side) => side.side === 'second')),
      boxPosition: position,
      isExcluded: card.is_excluded === 1,
      isUnboxed: card.progress_id !== null && position === null,
      lastAnsweredAt: card.last_answered_at ?? null,
      reviewIntervalMs: card.review_interval_ms === null || card.review_interval_ms === undefined ? null : Number(card.review_interval_ms),
      createdAt: card.created_at,
      updatedAt: card.updated_at,
    }
  })
}
