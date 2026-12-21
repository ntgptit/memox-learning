export const SUPPORTED_LOCALES = ['vi', 'en', 'ko'] as const
export type AppLocale = (typeof SUPPORTED_LOCALES)[number]
export const DEFAULT_LOCALE: AppLocale = 'vi'

export const LANGUAGE_NAME: Record<AppLocale, string> = { vi: 'Tiếng Việt', en: 'English', ko: '한국어' }

export function isAppLocale(value: unknown): value is AppLocale {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value)
}
