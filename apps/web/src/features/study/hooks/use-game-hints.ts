import { useCallback, useMemo, useState } from 'react'

import { PREFERENCE_TABLES, readPreferences, savePreference } from '@/features/preferences'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { createLogger } from '@/shared/logging/logger'

import { useFirstRunHint } from './use-first-run-hint'

const log = createLogger('game-hints')

export interface GameHints {
  recall: { shown: boolean; dismiss: () => void }
  fillRight: { needed: boolean; neverShow: () => void }
  forget: { needed: boolean; markSeen: () => void }
}

export function useGameHints(database: LocalDatabase | null, ownerId: string, game: string | null, force = false): GameHints {
  const account = useMemo(() => ({ database, ownerId }), [database, ownerId])
  const recall = useFirstRunHint({ preference: 'game.recall_hint_seen', storageKey: 'studybloom.recall-hint', account, blocked: game !== 'recall', force })
  const preferences = useLiveRead(database, readPreferences, PREFERENCE_TABLES)
  const [rightSeen, setRightSeen] = useState(false)
  const neverShow = useCallback(() => {
    setRightSeen(true)
    if (database === null) return
    savePreference(database, ownerId, 'game.fill_right_hint_seen', true).catch((error: unknown) => log.warn('saving the Fill hint flag failed', error))
  }, [database, ownerId])
  const [forgetSeen, setForgetSeen] = useState(false)
  const markForgetSeen = useCallback(() => {
    setForgetSeen(true)
    if (database === null) return
    savePreference(database, ownerId, 'game.forget_hint_seen', true).catch((error: unknown) => log.warn('saving the forget hint flag failed', error))
  }, [database, ownerId])
  const needed = !rightSeen && preferences.status === 'ready' && !preferences.data['game.fill_right_hint_seen']
  return { recall: { shown: recall.shown, dismiss: recall.dismiss }, fillRight: { needed, neverShow }, forget: { needed: !forgetSeen && preferences.status === 'ready' && !preferences.data['game.forget_hint_seen'], markSeen: markForgetSeen } }
}
