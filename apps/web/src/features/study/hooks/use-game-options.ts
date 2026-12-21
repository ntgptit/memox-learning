import { useCallback, useEffect, useState } from 'react'

import { readPreferences, type PreferenceValues } from '@/features/preferences'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import { createLogger } from '@/shared/logging/logger'

import { DEFAULT_GAME_OPTIONS, gameOptions, type GameOptions } from '../domain/game-options'

const log = createLogger('game-options')

export function useGameOptionsState(database: SqlDatabase | null): { options: GameOptions; reload: () => Promise<void> } {
  const [options, setOptions] = useState<GameOptions>(DEFAULT_GAME_OPTIONS)
  const apply = useCallback((values: PreferenceValues) => {
    setOptions(
      gameOptions({
        recallTimerSeconds: values['game.recall.timer_seconds'],
        fillSeparators: values['game.fill.separators'],
        fillCaseByLanguage: values['game.fill.case_sensitive'],
      }),
    )
  }, [])
  useEffect(() => {
    if (database === null) return
    let current = true
    readPreferences(database).then(
      (values) => current && apply(values),
      (error: unknown) => log.error('reading the game options failed', error),
    )
    return () => {
      current = false
    }
  }, [database, apply])
  const reload = useCallback(async () => {
    if (database === null) return
    try {
      apply(await readPreferences(database))
    } catch (error) {
      log.error('reading the game options failed', error)
    }
  }, [database, apply])
  return { options, reload }
}

export function useGameOptions(database: SqlDatabase | null): GameOptions {
  return useGameOptionsState(database).options
}
