export const APP_THEMES = ['studybloom-bloom', 'studybloom-ink', 'studybloom-terracotta'] as const
export type AppTheme = (typeof APP_THEMES)[number]

export const DEFAULT_APP_THEME: AppTheme = 'studybloom-bloom'

export function isAppTheme(value: unknown): value is AppTheme {
  return typeof value === 'string' && (APP_THEMES as readonly string[]).includes(value)
}
