import { useCallback } from 'react'

import { selectPartsOfSpeech } from '@/features/languages'
import { queryAll } from '@/infrastructure/powersync/sql-statement'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLiveRead } from '@/shared/hooks/use-live-read'

export interface PartOfSpeechOption {
  id: number
  label: string
  is_active?: number | null
}

const TABLES = ['parts_of_speech'] as const

export function usePartsOfSpeech(): PartOfSpeechOption[] {
  const database = useLocalDatabase()
  const load = useCallback(async (db: NonNullable<typeof database>) => {
    const rows = await queryAll(db, selectPartsOfSpeech, [])
    return rows.map((row) => ({ id: Number(row.id), label: row.abbreviation, is_active: row.is_active ?? null }))
  }, [])
  const read = useLiveRead(database, load, TABLES)
  return read.status === 'ready' ? read.data : []
}
