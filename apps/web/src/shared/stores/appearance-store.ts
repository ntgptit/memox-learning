import { create } from 'zustand'

import { DEFAULT_LOCALE, type AppLocale } from '@/l10n/messages'
import { DEFAULT_APP_THEME, type AppTheme } from '@/shared/lib/app-theme'
import { readAppearanceCache } from '@/shared/lib/appearance-cache'
import { DEFAULT_TEXT_SIZE, type TextSize } from '@/shared/lib/text-size'

export type ThemePreference = 'system' | 'light' | 'dark'

interface AppearanceState {
  theme: ThemePreference
  appTheme: AppTheme
  locale: AppLocale
  textSize: TextSize
  setTheme: (theme: ThemePreference) => void
  setAppTheme: (appTheme: AppTheme) => void
  setTextSize: (textSize: TextSize) => void
  setLocale: (locale: AppLocale) => void
}

const initial = readAppearanceCache()

export const useAppearanceStore = create<AppearanceState>()((set) => ({
  theme: initial?.theme ?? 'system',
  appTheme: initial?.appTheme ?? DEFAULT_APP_THEME,
  locale: initial?.locale ?? DEFAULT_LOCALE,
  textSize: initial?.textSize ?? DEFAULT_TEXT_SIZE,
  setTheme: (theme) => set({ theme }),
  setAppTheme: (appTheme) => set({ appTheme }),
  setTextSize: (textSize) => set({ textSize }),
  setLocale: (locale) => set({ locale }),
}))

export function resolveDarkMode(theme: ThemePreference, systemPrefersDark: boolean): boolean {
  if (theme === 'system') {
    return systemPrefersDark
  }
  return theme === 'dark'
}

export function applyDarkClass(theme: ThemePreference): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  const systemPrefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches === true
  const dark = resolveDarkMode(theme, systemPrefersDark)
  document.documentElement.classList.toggle('dark', dark)
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light')
}
