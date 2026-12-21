import { useLiveRead, type TableChangeSource } from '@/shared/hooks/use-live-read'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { readSpeechLanguages, SPEECH_LANGUAGE_TABLES } from '../data/speech-languages'

export function useSpeechLanguages(database: (SqlDatabase & TableChangeSource) | null) {
  return useLiveRead(database, readSpeechLanguages, SPEECH_LANGUAGE_TABLES)
}
