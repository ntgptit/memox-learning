import { usePowerSyncOrNull } from '@powersync/react'
import { useEffect } from 'react'

import { PREFERENCE_TABLES, readPreferences } from '@/features/preferences'
import { useLiveRead, type TableChangeSource } from '@/shared/hooks/use-live-read'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import { spokenText } from '@/features/audio'
import { setSpeechRate, setSpeechTextTransform, setSpeechVoices } from '@/shared/lib/speech'
import { useAutoReadStore } from '@/shared/hooks/use-auto-read'
import { writeAppearanceCache } from '@/shared/lib/appearance-cache'
import { useAppearanceStore } from '@/shared/stores/appearance-store'

export function PreferencesBridge() {
  const database = usePowerSyncOrNull() satisfies (SqlDatabase & TableChangeSource) | null
  const read = useLiveRead(database, readPreferences, PREFERENCE_TABLES)
  const setTheme = useAppearanceStore((state) => state.setTheme)
  const setAppTheme = useAppearanceStore((state) => state.setAppTheme)
  const setLocale = useAppearanceStore((state) => state.setLocale)
  const setTextSize = useAppearanceStore((state) => state.setTextSize)
  const values = read.status === 'ready' ? read.data : null

  useEffect(() => {
    useAutoReadStore.setState({ enabled: values?.['speech.auto_read'] ?? true })
  }, [values])

  useEffect(() => () => { useAutoReadStore.setState({ enabled: false }) }, [])

  useEffect(() => {
    if (values === null) return
    setTheme(values['appearance.theme'])
    setAppTheme(values['appearance.app_theme'])
    setLocale(values['ui.locale'])
    setTextSize(values['appearance.text_size'])
    writeAppearanceCache({ theme: values['appearance.theme'], appTheme: values['appearance.app_theme'], locale: values['ui.locale'], textSize: values['appearance.text_size'] })
    setSpeechRate(values['speech.rate'])
    setSpeechVoices(values['speech.voices'])
    const rules = values['speech.skip_rules']
    setSpeechTextTransform((text) => spokenText(text, rules))
  }, [values, setTheme, setAppTheme, setLocale, setTextSize])

  return null
}
