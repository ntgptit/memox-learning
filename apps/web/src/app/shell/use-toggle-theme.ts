import { useCallback, useContext, useEffect, useState } from 'react'

import { AuthContext } from '@/features/auth'
import { useSavePreference } from '@/features/preferences'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { applyDarkClass, useAppearanceStore, type ThemePreference } from '@/shared/stores/appearance-store'

function systemPrefersDark(): boolean {
  if (typeof window === 'undefined') return false
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches === true
}

function readDomDark(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.classList.contains('dark')) return true
  return systemPrefersDark()
}

function currentDarkMode(theme: ThemePreference, systemDark: boolean): boolean {
  if (theme === 'dark') return true
  if (theme === 'light') return false
  return systemDark
}

export function useThemeToggle(): { isDark: boolean; toggle: () => void } {
  const theme = useAppearanceStore((state) => state.theme)
  const [systemDark, setSystemDark] = useState(readDomDark)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const sync = () => setSystemDark(readDomDark())
    sync()
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    media?.addEventListener?.('change', sync)
    const observer = typeof MutationObserver === 'undefined' ? null : new MutationObserver(sync)
    observer?.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => {
      media?.removeEventListener?.('change', sync)
      observer?.disconnect()
    }
  }, [theme])

  const isDark = currentDarkMode(theme, systemDark)
  const database = useLocalDatabase()
  const auth = useContext(AuthContext)
  const ownerId = auth?.state.status === 'signedIn' ? auth.state.session.user.id : ''
  const save = useSavePreference(database, ownerId)

  const toggle = useCallback(() => {
    const store = useAppearanceStore.getState()
    const previous = store.theme
    const next: ThemePreference = currentDarkMode(previous, readDomDark()) ? 'light' : 'dark'
    store.setTheme(next)
    applyDarkClass(next)
    if (database !== null && ownerId !== '') {
      save('appearance.theme', next, () => {
        useAppearanceStore.getState().setTheme(previous)
        applyDarkClass(previous)
      })
    }
  }, [database, ownerId, save])

  return { isDark, toggle }
}
