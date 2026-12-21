import { useEffect, useState } from 'react'

import type { TableChangeSource } from '@/shared/hooks/use-live-read'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import { createLogger } from '@/shared/logging/logger'

import { readGuessExtras } from '../data/guess-extras'
import type { GuessOption } from '../domain/guess-options'
import type { LearningScope } from '../domain/session-state'

const log = createLogger('guess-extras')
const NONE: readonly GuessOption[] = []

export function useGuessExtras(database: SqlDatabase | null, scope: LearningScope): readonly GuessOption[] {
  const [extras, setExtras] = useState<readonly GuessOption[]>(NONE)
  useEffect(() => {
    if (database === null) return
    let cancelled = false
    let revision = 0
    const refresh = () => {
      const current = ++revision
      readGuessExtras(database, scope).then(
        (rows) => !cancelled && current === revision && setExtras(rows),
        (error: unknown) => log.warn('reading spare Guess options failed', error),
      )
    }
    refresh()
    const source = database as SqlDatabase & Partial<TableChangeSource>
    const stop = source.onChangeWithCallback?.({ onChange: refresh }, { tables: ['cards', 'card_sides', 'decks'] })
    return () => {
      cancelled = true
      stop?.()
    }
  }, [database, scope])
  return extras
}
