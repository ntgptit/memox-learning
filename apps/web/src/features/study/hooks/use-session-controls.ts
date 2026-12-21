import { useCallback, useState } from 'react'

import { FILL_SEPARATOR_CHOICES, savePreference } from '@/features/preferences'
import { ProgressMaintenanceRepository } from '@/features/srs'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import { createLogger } from '@/shared/logging/logger'

import type { GameOptions } from '../domain/game-options'
import type { SessionCard } from '../domain/session-card'
import type { StudyGameSettings } from '../ui/study-game-settings-dialog'
import { useAutoReadToggle } from './use-auto-read-toggle'
import { useCardActions } from './use-card-actions'
import type { SessionMenuConfig } from '../screens/use-game-menu'
import { useSpeechControls } from './use-speech-controls'

const log = createLogger('session-controls')

export function useSessionControls(database: SqlDatabase | null, ownerId: string, wordLanguage: string | undefined, gameOptions: GameOptions, reloadGameOptions: () => Promise<void>) {
  const t = useT()
  const toast = useToast()
  const cardActions = useCardActions(database)
  const speech = useSpeechControls(database, ownerId, wordLanguage)
  const autoRead = useAutoReadToggle(database, ownerId)
  const [hiddenIds, setHiddenIds] = useState<ReadonlySet<string>>(new Set())

  const refreshHidden = useCallback(
    (card: SessionCard | undefined) => {
      if (database === null || card === undefined) return
      new ProgressMaintenanceRepository(database).excludedIds([card.cardId]).then(
        (excluded) =>
          setHiddenIds((current) => {
            if (excluded.has(card.cardId) === current.has(card.cardId)) return current
            const next = new Set(current)
            if (excluded.has(card.cardId)) next.add(card.cardId)
            else next.delete(card.cardId)
            return next
          }),
        (error: unknown) => log.error('reading the hidden words failed', error),
      )
    },
    [database],
  )

  const toggleHidden = (card: SessionCard, hidden: boolean) =>
    cardActions.setHidden(card, hidden, (cardId, now) =>
      setHiddenIds((current) => {
        const next = new Set(current)
        if (now) next.add(cardId)
        else next.delete(cardId)
        return next
      }),
    )

  const saveGameSettings = async (settings: StudyGameSettings, card: SessionCard) => {
    if (database === null) return
    try {
      if (settings.game === 'recall') {
        await savePreference(database, ownerId, 'game.recall.timer_seconds', settings.timerSeconds)
      } else {
        const base = card.front.lang.toLowerCase().split(/[-_]/)[0] ?? card.front.lang
        await savePreference(database, ownerId, 'game.fill.case_sensitive', { ...gameOptions.fillMatchOptions.caseByLanguage, [base]: settings.caseSensitive })
        await savePreference(
          database,
          ownerId,
          'game.fill.separators',
          FILL_SEPARATOR_CHOICES.filter((separator) => settings.separators.includes(separator)),
        )
      }
      await reloadGameOptions()
    } catch (error) {
      log.error('saving the game settings failed', error)
      toast.add({ title: t('settings.study.saveFailed'), type: 'error', priority: 'high' })
    }
  }

  const menu: SessionMenuConfig = {
    hiddenIds,
    onToggleHidden: toggleHidden,
    onCopy: cardActions.copyWord,
    onOpen: refreshHidden,
    autoRead: autoRead.enabled,
    canRead: speech.canRead,
    onToggleAutoRead: autoRead.toggle,
    onSaveSettings: saveGameSettings,
  }
  return { menu, speech, cardActions }
}
