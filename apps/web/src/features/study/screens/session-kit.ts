import { useCallback, useMemo, useState } from 'react'

import { useKeyboardMode } from '@/features/preferences'
import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { saveCardTexts } from '../data/card-text-edit'
import { fillCaseSensitive } from '../domain/fill-answer'
import type { GameOptions } from '../domain/game-options'
import type { NewLearningStep } from '../domain/new-learning-flow'
import type { SessionCard } from '../domain/session-card'
import { useCardFontControls } from '../hooks/use-card-font-controls'
import { useGameHints } from '../hooks/use-game-hints'
import { useReviewSwipeHint } from '../hooks/use-review-swipe-hint'
import { useSpeechRateHint } from '../hooks/use-speech-rate-hint'
import { useSessionControls } from '../hooks/use-session-controls'
import type { StudyGameSettings } from '../ui/study-game-settings-dialog'
import type { SessionToolsProps } from '../ui/session-tools-bar'
import { languageName } from '../ui/use-language-name'

const log = createLogger('session-kit')

export interface SessionKitOptions {
  database: LocalDatabase | null
  ownerId: string
  locale: string
  game: NewLearningStep | null
  card: SessionCard | undefined
  languages: readonly string[]
  gameOptions: GameOptions
  reloadGameOptions: () => Promise<void>
  onCardSaved: (card: SessionCard) => void
}

export function useSessionKit({ database, ownerId, locale, game, card, languages, gameOptions, reloadGameOptions, onCardSaved }: SessionKitOptions) {
  const t = useT()
  const toast = useToast()
  const { menu, speech } = useSessionControls(database, ownerId, card?.front.lang, gameOptions, reloadGameOptions)
  const font = useCardFontControls(database, ownerId)
  const hints = useGameHints(database, ownerId, game)
  const account = useMemo(() => ({ database, ownerId }), [database, ownerId])
  const inReview = game === 'review'
  const [swipeShown, dismissSwipe, swipeSettled] = useReviewSwipeHint(false, account, inReview)
  const [rateHintShown, dismissRateHint] = useSpeechRateHint(!speech.canRead || game === null || (inReview && (!swipeSettled || swipeShown)), false, account)
  const [menuDialogOpen, setMenuDialogOpen] = useState(false)
  const [editing, setEditing] = useState<SessionCard | null>(null)
  const keyboardMode = useKeyboardMode()

  const settingsOf = (shown: SessionCard): StudyGameSettings | null => {
    if (game === 'recall') return { game: 'recall', timerSeconds: gameOptions.recallTimerSeconds }
    if (game !== 'fill') return null
    return {
      game: 'fill',
      caseSensitive: fillCaseSensitive(shown.front.lang, gameOptions.fillMatchOptions.caseByLanguage),
      language: languageName(shown.front.lang, locale),
      separators: gameOptions.fillMatchOptions.separators ?? [],
    }
  }

  const tools: SessionToolsProps | null =
    game === null
      ? null
      : {
          font: { languages, modifierOf: font.modifierOf, onChange: font.setModifier, disabled: !font.ready },
          rate: speech.canRead ? { rate: speech.rate, onChange: speech.setRate, hint: { shown: rateHintShown, onDismiss: dismissRateHint } } : null,
          menu: {
            game,
            onDialogOpenChange: setMenuDialogOpen,
            hidden: card === undefined || game === 'match' ? null : menu.hiddenIds.has(card.cardId),
            onOpen: () => menu.onOpen?.(card),
            onToggleHidden: () => card !== undefined && menu.onToggleHidden(card, !menu.hiddenIds.has(card.cardId)),
            autoRead: menu.canRead ? menu.autoRead : null,
            onToggleAutoRead: menu.onToggleAutoRead,
            onCopy: card === undefined || game === 'match' ? undefined : () => menu.onCopy(card),
            settings: card === undefined ? null : settingsOf(card),
            onSaveSettings: (settings) => (card === undefined ? Promise.resolve() : menu.onSaveSettings(settings, card)),
          },
        }

  const save = useCallback(
    async (texts: { first: string; second: string }): Promise<boolean> => {
      const shown = editing
      if (database === null || shown === null) return false
      try {
        await saveCardTexts(database, shown.cardId, texts)
        onCardSaved({ ...shown, front: { ...shown.front, text: texts.first }, back: { ...shown.back, text: texts.second } })
        toast.add({ title: t('study.card.saved'), type: 'success' })
        return true
      } catch (error) {
        log.error('saving the card texts failed', error)
        toast.add({ title: t('study.card.saveFailed'), type: 'error', priority: 'high' })
        return false
      }
    },
    [database, editing, onCardSaved, t, toast],
  )

  return {
    tools,
    menuDialogOpen,
    cardFont: font.modifierOf,
    keyboardMode,
    hints,
    swipeHint: { shown: inReview && swipeShown, dismiss: dismissSwipe },
    edit: { card: editing, open: (shown: SessionCard) => setEditing(shown), close: () => setEditing(null), save },
  }
}
