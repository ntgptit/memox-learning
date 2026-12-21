import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import type { TableChangeSource } from '@/shared/hooks/use-live-read'
import type { KeyboardMode } from '@/shared/lib/keyboard-mode'
import type { SqlDatabase } from '@/shared/lib/sql-database'

import { usePreferences, usePreferenceValues } from './use-preferences'

export function useKeyboardMode(): KeyboardMode | null {
  const preferences = usePreferenceValues(useLocalDatabase())
  return preferences.status === 'ready' ? preferences.data['input.keyboard.mode'] : null
}

export function useKeyboardModeSetting(database: (SqlDatabase & TableChangeSource) | null, ownerId: string) {
  const { read, save } = usePreferences(database, ownerId)
  return {
    mode: read.status === 'ready' ? read.data['input.keyboard.mode'] : null,
    setMode: (mode: KeyboardMode) => save('input.keyboard.mode', mode),
  }
}
