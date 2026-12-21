import { defineStatement } from '@/infrastructure/powersync/sql-statement'

import selectCardFaceSql from './sql/select-card-face.sql?raw'
import selectFirstNewCardSql from './sql/select-first-new-card.sql?raw'

export const selectCardFace = defineStatement<
  [string],
  { text: string; transcription: string | null; lang: string | null; meaning: string | null; meaning_lang: string | null }
>(selectCardFaceSql)
export const selectFirstNewCard = defineStatement<[string, number], { id: string }>(selectFirstNewCardSql)
