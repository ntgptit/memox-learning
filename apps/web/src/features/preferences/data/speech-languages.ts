import type { SqlDatabase } from '@/shared/lib/sql-database'
import { selectSpeechLanguages } from './statements'

export const SPEECH_LANGUAGE_TABLES = ['languages', 'decks'] as const

export interface SpeechLanguage {
  code: string
  name: string
}

export async function readSpeechLanguages(database: SqlDatabase): Promise<SpeechLanguage[]> {
  return database.getAll<SpeechLanguage>(
    selectSpeechLanguages.sql,
  )
}
