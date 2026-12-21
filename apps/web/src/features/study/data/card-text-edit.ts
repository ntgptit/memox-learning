import { CardNotFoundError, CardRepository, type CardSide } from '@/features/catalogue'
import type { SqlDatabase } from '@/shared/lib/sql-database'

export async function saveCardTexts(database: SqlDatabase, cardId: string, texts: { first: string; second: string }): Promise<void> {
  const repository = new CardRepository(database)
  const card = await repository.getById(cardId)
  if (card === null) throw new CardNotFoundError(cardId)
  const side = (stored: CardSide, text: string) => ({
    text,
    transcription: stored.transcription,
    example: stored.example,
    note: stored.note,
    genderIds: stored.genderIds,
  })
  await repository.update(cardId, {
    deckId: card.deckId,
    partOfSpeechId: card.partOfSpeechId,
    first: side(card.first, texts.first),
    second: side(card.second, texts.second),
  })
}
