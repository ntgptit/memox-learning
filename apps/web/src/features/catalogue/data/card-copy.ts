import type { SqlExecutor } from '@/shared/lib/sql-database'

import type { CardSideName, NormalizedCardSide } from '../domain/card-draft'
import { CardNotFoundError, CopyToSameDeckError } from './card-errors'
import { assertHoldsNoSubDecks, assertSameLanguagePair } from './card-guards'
import { insertCard, insertCopiedCardProgress, selectCardOwnerAndDeck, selectCardProgress, selectCardSideGenderIds, selectCardSides } from './card-statements'

export type InsertSide = (transaction: SqlExecutor, ownerId: string, cardId: string, side: CardSideName, value: NormalizedCardSide, now: string) => Promise<void>

export async function copyCardsIn(transaction: SqlExecutor, cardIds: readonly string[], targetDeckId: string, startMs: number, createId: () => string, insertSide: InsertSide): Promise<void> {
  for (const [index, cardId] of cardIds.entries()) {
    const card = await transaction.getOptional<{ owner_id: string; deck_id: string; part_of_speech_id: number | null }>(
      selectCardOwnerAndDeck.sql,
      [cardId],
    )
    if (card === null) throw new CardNotFoundError(cardId)
    if (card.deck_id === targetDeckId) throw new CopyToSameDeckError(cardId)
    await assertSameLanguagePair(transaction, cardId, card.deck_id, targetDeckId)
    await assertHoldsNoSubDecks(transaction, targetDeckId)

    const now = new Date(startMs + index).toISOString()
    const copyId = createId()
    await transaction.execute(
      insertCard.sql,
      [copyId, card.owner_id, targetDeckId, card.part_of_speech_id, now, now],
    )
    const sides = await transaction.getAll<{ id: string; side: CardSideName; text: string; transcription: string | null; example: string | null; note: string | null }>(
      selectCardSides.sql,
      [cardId],
    )
    for (const side of sides) {
      const genders = await transaction.getAll<{ gender_id: number }>(selectCardSideGenderIds.sql, [side.id])
      await insertSide(
        transaction,
        card.owner_id,
        copyId,
        side.side,
        { text: side.text, transcription: side.transcription, example: side.example, note: side.note, genderIds: genders.map((row) => Number(row.gender_id)).sort((a, b) => a - b) },
        now,
      )
    }
    const progress = await transaction.getOptional<{ box_id: string | null; attempt_count: number; success_count: number; is_excluded: number; last_answered_at: string }>(
      selectCardProgress.sql,
      [cardId],
    )
    await transaction.execute(
      insertCopiedCardProgress.sql,
      [copyId, card.owner_id, progress?.box_id ?? null, progress?.attempt_count ?? 0, progress?.success_count ?? 0, progress?.is_excluded ?? 0, progress?.last_answered_at ?? now, now, now],
    )
  }

}
