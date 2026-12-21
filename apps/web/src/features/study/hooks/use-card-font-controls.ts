import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { readPreferences, savePreference } from '@/features/preferences'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { cardFontModifierOf, withCardFontModifier } from '@/shared/lib/card-font'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import { createLogger } from '@/shared/logging/logger'

const log = createLogger('card-font')

export interface CardFontControls {
  ready: boolean
  modifierOf: (languageCode: string) => number
  setModifier: (languageCode: string, modifier: number) => void
}

export function useCardFontControls(database: SqlDatabase | null, ownerId: string): CardFontControls {
  const t = useT()
  const toast = useToast()
  const [modifiers, setModifiers] = useState<Record<string, number> | null>(null)
  const latest = useRef<Record<string, number> | null>(null)
  useEffect(() => {
    latest.current = modifiers
  }, [modifiers])

  useEffect(() => {
    if (database === null) return
    let current = true
    readPreferences(database).then(
      (values) => {
        if (current) setModifiers(values['game.card_font'])
      },
      (error: unknown) => log.error('reading the card font failed', error),
    )
    return () => {
      current = false
    }
  }, [database])

  const modifierOf = useCallback((languageCode: string) => cardFontModifierOf(modifiers ?? {}, languageCode), [modifiers])

  const setModifier = useCallback(
    (languageCode: string, modifier: number) => {
      const base = latest.current
      if (database === null || base === null) return
      const next = withCardFontModifier(base, languageCode, modifier)
      latest.current = next
      setModifiers(next)
      savePreference(database, ownerId, 'game.card_font', next).catch((error: unknown) => {
        log.error('saving the card font failed', error)
        toast.add({ title: t('settings.study.saveFailed'), type: 'error', priority: 'high' })
      })
    },
    [database, ownerId, latest, toast, t],
  )

  return useMemo(() => ({ ready: modifiers !== null, modifierOf, setModifier }), [modifiers, modifierOf, setModifier])
}
