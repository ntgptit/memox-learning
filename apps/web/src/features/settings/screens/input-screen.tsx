import { useKeyboardModeSetting } from '@/features/preferences'
import { KEYBOARD_MODES } from '@/shared/lib/keyboard-mode'

import { InputView } from '../ui/input-view'
import { SettingsLoading } from '../ui/settings-loading'

import type { SettingsData } from './use-settings-data'

export function InputScreen({ data }: { data: SettingsData }) {
  const { mode, setMode } = useKeyboardModeSetting(data.database, data.ownerId)
  if (mode === null) return <SettingsLoading />
  return <InputView modes={KEYBOARD_MODES} mode={mode} onMode={setMode} />
}
