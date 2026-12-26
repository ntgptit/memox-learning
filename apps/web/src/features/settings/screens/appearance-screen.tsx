import { useContext } from 'react'
import { flushSync } from 'react-dom'

import { AuthContext } from '@/features/auth'
import { useDueTotal } from '@/features/study'
import type { AppLocale } from '@/l10n/messages'
import type { TextSize } from '@/shared/lib/text-size'
import { withThemeReveal, type RevealOrigin } from '@/shared/lib/view-transition'
import { applyDarkClass, useAppearanceStore, type ThemePreference } from '@/shared/stores/appearance-store'

import { AppearanceView } from '../ui/appearance-view'

import type { SettingsData } from './use-settings-data'

export function AppearanceScreen({ data }: { data: SettingsData }) {
  const auth = useContext(AuthContext)
  const service = auth?.service ?? null
  const theme = useAppearanceStore((state) => state.theme)
  const textSize = useAppearanceStore((state) => state.textSize)
  const locale = useAppearanceStore((state) => state.locale)
  const dueToday = useDueTotal(data.database)

  const changeTheme = (next: ThemePreference, from: RevealOrigin) => {
    const store = useAppearanceStore.getState()
    const previous = store.theme
    withThemeReveal(
      () =>
        flushSync(() => {
          store.setTheme(next)
          applyDarkClass(next)
        }),
      from,
    )
    data.save('appearance.theme', next, () => {
      useAppearanceStore.getState().setTheme(previous)
      applyDarkClass(previous)
    })
  }
  const changeTextSize = (next: TextSize) => {
    const previous = useAppearanceStore.getState().textSize
    useAppearanceStore.getState().setTextSize(next)
    data.save('appearance.text_size', next, () => useAppearanceStore.getState().setTextSize(previous))
  }
  const changeLocale = (next: AppLocale) => {
    const previous = useAppearanceStore.getState().locale
    useAppearanceStore.getState().setLocale(next)
    data.save('ui.locale', next, () => useAppearanceStore.getState().setLocale(previous))
    void service?.setUserData({ locale: next }).catch(() => undefined)
  }

  return <AppearanceView theme={theme} textSize={textSize} locale={locale} dueToday={dueToday} onTheme={changeTheme} onTextSize={changeTextSize} onLocale={changeLocale} />
}
