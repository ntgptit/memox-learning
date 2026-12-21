import { SRS_NEW_POSITION } from '@/features/srs'
import { queryOptional, type SqlReader } from '@/infrastructure/powersync/sql-statement'

import { selectCardFace, selectFirstNewCard } from './statements'

export const HOME_CARD_TABLES = ['cards', 'card_sides', 'card_progress', 'srs_boxes', 'decks', 'languages'] as const

export interface HomeCardFace {
  text: string
  transcription: string | null
  lang: string
  meaning: string | null
  meaningLang: string
}

export async function readCardFace(database: SqlReader, cardId: string): Promise<HomeCardFace | null> {
  const row = await queryOptional(database, selectCardFace, [cardId])
  if (row === null) return null
  return {
    text: row.text,
    transcription: row.transcription === '' ? null : row.transcription,
    lang: row.lang ?? '',
    meaning: row.meaning === '' ? null : row.meaning,
    meaningLang: row.meaning_lang ?? '',
  }
}

export async function readFirstNewCardId(database: SqlReader, deckId: string): Promise<string | null> {
  const row = await queryOptional(database, selectFirstNewCard, [deckId, SRS_NEW_POSITION])
  return row?.id ?? null
}
