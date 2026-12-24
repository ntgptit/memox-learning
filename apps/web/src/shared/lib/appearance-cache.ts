import { SUPPORTED_LOCALES, type AppLocale } from '@/l10n/messages'
import { DEFAULT_APP_THEME, isAppTheme, type AppTheme } from '@/shared/lib/app-theme'
import { DEFAULT_TEXT_SIZE, isTextSize, readTextSize, type TextSize } from '@/shared/lib/text-size'

export const APPEARANCE_CACHE_KEY = 'sb.appearance'

export type CachedTheme = 'system' | 'light' | 'dark'

export interface AppearanceCache {
  theme: CachedTheme
  locale: AppLocale
  textSize: TextSize
  appTheme?: AppTheme
}

const THEMES: readonly CachedTheme[] = ['system', 'light', 'dark']

function defaultStorage(): Storage | undefined {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}

export function readAppearanceCache(storage: Storage | undefined = defaultStorage()): AppearanceCache | null {
  if (!storage) return null
  try {
    const parsed: unknown = JSON.parse(storage.getItem(APPEARANCE_CACHE_KEY) ?? 'null')
    if (typeof parsed !== 'object' || parsed === null) return null
    const { theme, locale, textSize, palette, appTheme } = parsed as Record<string, unknown>
    if (!THEMES.includes(theme as CachedTheme)) return null
    if (!SUPPORTED_LOCALES.includes(locale as AppLocale)) return null
    const size = readTextSize(textSize ?? (typeof palette === 'object' && palette !== null ? (palette as Record<string, unknown>).textSize : undefined))
    const base: AppearanceCache = { theme: theme as CachedTheme, locale: locale as AppLocale, textSize: isTextSize(size) ? size : DEFAULT_TEXT_SIZE }
    return { ...base, appTheme: isAppTheme(appTheme) ? appTheme : DEFAULT_APP_THEME }
  } catch {
    return null
  }
}

export function writeAppearanceCache(
  value: AppearanceCache,
  storage: Storage | undefined = defaultStorage(),
): void {
  if (!storage) return
  try {
    storage.setItem(APPEARANCE_CACHE_KEY, JSON.stringify(value))
  } catch {
  }
}
